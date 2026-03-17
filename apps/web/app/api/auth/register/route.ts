import { hash } from "bcryptjs";
import { MongoClient } from "mongodb";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getDbName(uri: string): string {
  const cleanUri = uri.split("?")[0];
  const lastSlash = cleanUri.lastIndexOf("/");
  const dbName = cleanUri.slice(lastSlash + 1);
  return dbName || "canary";
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const mongoUrl = process.env.MONGODB_URL;
  if (!mongoUrl) {
    return NextResponse.json({ error: "Server is missing MONGODB_URL" }, { status: 500 });
  }

  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
  } | null;

  const email = body?.email?.trim().toLowerCase();
  const password = body?.password ?? "";

  if (!email || !isValidEmail(email)) {
    return NextResponse.json({ error: "A valid email is required" }, { status: 400 });
  }

  if (password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
  }

  const client = new MongoClient(mongoUrl);

  await client.connect();
  const db = client.db(getDbName(mongoUrl));
  const users = db.collection("User");

  const existing = await users.findOne({ email });

  if (existing) {
    await client.close();
    return NextResponse.json({ error: "Email is already registered" }, { status: 409 });
  }

  const passwordHash = await hash(password, 12);
  const insert = await users.insertOne({
    email,
    passwordHash,
    createdAt: new Date()
  });

  await client.close();

  return NextResponse.json(
    {
      user: {
        id: insert.insertedId.toHexString(),
        email
      }
    },
    { status: 201 }
  );
}
