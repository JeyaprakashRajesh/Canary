import { PrismaClient } from "@canary/db";
import { redirect } from "next/navigation";
import NewScanForm from "../components/NewScanForm";
import { getAuthenticatedUser } from "../../lib/auth";

const prisma = new PrismaClient();

export default async function NewScanPage() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/signin");
  }

  const projects = process.env.E2E_BYPASS_AUTH === "1"
    ? []
    : await prisma.project.findMany({
      where: {
        userId: user.id
      },
      orderBy: {
        createdAt: "desc"
      },
      select: {
        id: true,
        name: true
      }
    });

  return (
    <main className="page-wrap">
      <section className="panel">
        <p className="eyebrow">New Scan</p>
        <h1 className="hero-title">Scan any page for accessibility issues</h1>
        <p className="muted">Choose a project or create one inline, then monitor progress live.</p>
        <NewScanForm projects={projects} />
      </section>
    </main>
  );
}
