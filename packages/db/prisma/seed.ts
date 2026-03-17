import { MongoClient, ObjectId } from "mongodb";

function getDbName(uri: string): string {
  const cleanUri = uri.split("?")[0];
  const lastSlash = cleanUri.lastIndexOf("/");
  const dbName = cleanUri.slice(lastSlash + 1);
  return dbName || "canary";
}

async function main(): Promise<void> {
  const mongoUrl = process.env.MONGODB_URL;

  if (!mongoUrl) {
    throw new Error("MONGODB_URL is required to run seed.");
  }

  const client = new MongoClient(mongoUrl);
  await client.connect();

  const db = client.db(getDbName(mongoUrl));

  const users = db.collection("User");
  const projects = db.collection("Project");
  const scans = db.collection("Scan");
  const violations = db.collection("Violation");
  const fixes = db.collection("Fix");
  const contrastResults = db.collection("ContrastResult");

  const existingUser = await users.findOne({ email: "demo@canary.local" });
  let userId: ObjectId;

  if (existingUser?._id) {
    userId = existingUser._id as ObjectId;
  } else {
    const userInsert = await users.insertOne({
      email: "demo@canary.local",
      createdAt: new Date()
    });
    userId = userInsert.insertedId;
  }

  const projectInsert = await projects.insertOne({
    name: "Demo Project",
    userId,
    createdAt: new Date()
  });

  const scanInsert = await scans.insertOne({
    url: "https://example.com",
    status: "complete",
    projectId: projectInsert.insertedId,
    createdAt: new Date()
  });

  const imageViolationInsert = await violations.insertOne({
    scanId: scanInsert.insertedId,
    type: "image-alt",
    wcagLevel: "A",
    selector: "img.hero",
    impact: "serious"
  });

  await fixes.insertOne({
    violationId: imageViolationInsert.insertedId,
    codeBefore: '<img class="hero" src="/hero.jpg">',
    codeAfter: '<img class="hero" src="/hero.jpg" alt="Decorative hero image">',
    description: "Add descriptive alt text for non-decorative images."
  });

  const contrastViolationInsert = await violations.insertOne({
    scanId: scanInsert.insertedId,
    type: "color-contrast",
    wcagLevel: "AA",
    selector: ".cta-button",
    impact: "critical"
  });

  await contrastResults.insertOne({
    violationId: contrastViolationInsert.insertedId,
    ratio: 3.2,
    required: 4.5,
    fg: "#7A7A7A",
    bg: "#FFFFFF"
  });

  console.log("Seeded MongoDB demo records", {
    userId: userId.toHexString(),
    projectId: projectInsert.insertedId.toHexString(),
    scanId: scanInsert.insertedId.toHexString()
  });

  await client.close();
}

main().catch((error) => {
  console.error("Seeding failed", error);
  process.exit(1);
});
