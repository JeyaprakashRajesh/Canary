import { PrismaClient } from "@canary/db";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getAuthenticatedUser } from "../../../../lib/auth";

const prisma = new PrismaClient();

type RouteParams = {
  params: {
    id: string;
  };
};

export async function GET(request: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const scan = await prisma.scan.findFirst({
    where: {
      id: params.id,
      project: {
        user: {
          id: user.id
        }
      }
    },
    include: {
      violations: {
        include: {
          fix: true,
          contrastResult: true
        }
      }
    }
  });

  if (!scan) {
    return NextResponse.json({ error: "Scan not found" }, { status: 404 });
  }

  return NextResponse.json({ scan });
}
