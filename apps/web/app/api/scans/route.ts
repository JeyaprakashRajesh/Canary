import { PrismaClient } from "@canary/db";
import { MongoClient, ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getAuthenticatedUser } from "../../../lib/auth";
import { enqueueScan } from "../../../lib/queue";
import { suggestFixForViolation } from "../../../../worker/src/fixer";
import { runScan } from "../../../../worker/src/scanner";

const prisma = new PrismaClient();

function getDbName(uri: string): string {
  const cleanUri = uri.split("?")[0];
  const lastSlash = cleanUri.lastIndexOf("/");
  const dbName = cleanUri.slice(lastSlash + 1);
  return dbName || "canary";
}

async function persistInlineScanResult(
  db: import("mongodb").Db,
  scanId: string,
  report: Awaited<ReturnType<typeof runScan>>
): Promise<void> {
  const violations = db.collection("Violation");
  const contrasts = db.collection("ContrastResult");
  const fixes = db.collection("Fix");

  await violations.deleteMany({ scanId: new ObjectId(scanId) });

  for (const violation of report.violations) {
    const insertedViolation = await violations.insertOne({
      scanId: new ObjectId(scanId),
      type: violation.ruleId,
      wcagLevel: violation.wcag.level,
      selector: violation.selector,
      impact: violation.impact
    });

    if (violation.contrast) {
      await contrasts.insertOne({
        violationId: insertedViolation.insertedId,
        ratio: violation.contrast.ratio,
        required: violation.contrast.required,
        fg: violation.contrast.foreground,
        bg: violation.contrast.background
      });
    }

    const suggestedFix = suggestFixForViolation(violation);
    if (suggestedFix) {
      await fixes.insertOne({
        violationId: insertedViolation.insertedId,
        codeBefore: suggestedFix.codeBefore,
        codeAfter: suggestedFix.codeAfter,
        description: suggestedFix.description
      });
    }
  }
}

function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const mongoUrl = process.env.MONGODB_URL;
  if (!mongoUrl) {
    return NextResponse.json({ error: "Server is missing MONGODB_URL" }, { status: 500 });
  }

  const client = new MongoClient(mongoUrl);
  await client.connect();
  const db = client.db(getDbName(mongoUrl));
  const projects = db.collection("Project");
  const scans = db.collection("Scan");

  const body = (await request.json()) as {
    url?: string;
    projectId?: string;
  };

  const url = body.url?.trim();
  if (!url || !isValidUrl(url)) {
    return NextResponse.json({ error: "A valid http(s) URL is required" }, { status: 400 });
  }

  let projectId = body.projectId;
  if (projectId) {
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        userId: user.id
      }
    });

    if (!project) {
      await client.close();
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
  } else {
    const existingQuickProject = await projects.findOne({
      userId: new ObjectId(user.id),
      name: "Quick Scans"
    });

    if (existingQuickProject?._id) {
      projectId = existingQuickProject._id.toHexString();
    } else {
      const createdQuickProject = await projects.insertOne({
        userId: new ObjectId(user.id),
        name: "Quick Scans",
        createdAt: new Date()
      });
      projectId = createdQuickProject.insertedId.toHexString();
    }
  }

  const scanInsert = await scans.insertOne({
    url,
    status: "queued",
    projectId: new ObjectId(projectId as string),
    createdAt: new Date()
  });

  const scan = {
    id: scanInsert.insertedId.toHexString(),
    url,
    status: "queued",
    projectId: projectId as string
  };

  try {
    await enqueueScan({
      scanId: scan.id,
      url
    });
  } catch {
    let inlineFailureMessage: string | null = null;

    try {
      await scans.updateOne(
        { _id: new ObjectId(scan.id) },
        {
          $set: {
            status: "running"
          }
        }
      );

      const report = await runScan(url);
      await persistInlineScanResult(db, scan.id, report);

      await scans.updateOne(
        { _id: new ObjectId(scan.id) },
        {
          $set: {
            status: "complete"
          }
        }
      );

      await client.close();

      return NextResponse.json(
        {
          scan: {
            ...scan,
            status: "complete"
          },
          warning:
            "Queueing is unavailable, so this scan was processed inline. Configure REDIS_URL and worker for background processing."
        },
        { status: 201 }
      );
    } catch (inlineError) {
      inlineFailureMessage =
        inlineError instanceof Error ? inlineError.message : "Unknown inline scan failure";

      console.error("Inline scan fallback failed", {
        scanId: scan.id,
        url,
        error: inlineFailureMessage
      });

      await scans.updateOne(
        { _id: new ObjectId(scan.id) },
        {
          $set: {
            status: "failed"
          }
        }
      );
    }

    await client.close();

    return NextResponse.json(
      {
        scan: {
          ...scan,
          status: "failed"
        },
        warning: inlineFailureMessage
          ? `Scan was created but queueing is unavailable and inline processing failed: ${inlineFailureMessage}`
          : "Scan was created but queueing is unavailable. Configure REDIS_URL to process scans."
      },
      { status: 201 }
    );
  }

  await client.close();

  return NextResponse.json({ scan }, { status: 201 });
}
