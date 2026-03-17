import { PrismaClient } from "@canary/db";
import { MongoClient, ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getAuthenticatedUser } from "../../../lib/auth";

const prisma = new PrismaClient();

function getDbName(uri: string): string {
  const cleanUri = uri.split("?")[0];
  const lastSlash = cleanUri.lastIndexOf("/");
  const dbName = cleanUri.slice(lastSlash + 1);
  return dbName || "canary";
}

export async function GET(): Promise<NextResponse> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const projects = await prisma.project.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      _count: {
        select: {
          scans: true
        }
      }
    }
  });

  return NextResponse.json({ projects });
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

  const body = (await request.json()) as { name?: string };
  const name = body.name?.trim();

  if (!name) {
    return NextResponse.json({ error: "Project name is required" }, { status: 400 });
  }

  const client = new MongoClient(mongoUrl);
  await client.connect();

  const db = client.db(getDbName(mongoUrl));
  const projects = db.collection("Project");

  const insert = await projects.insertOne({
    name,
    userId: new ObjectId(user.id),
    createdAt: new Date()
  });

  await client.close();

  const project = {
    id: insert.insertedId.toHexString(),
    name,
    userId: user.id
  };

  return NextResponse.json({ project }, { status: 201 });
}
