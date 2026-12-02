/**
 * Seed data for the MAP Project & Review Hub.
 *
 * Creates starter user accounts only. No projects are seeded: add real
 * projects through the UI. Existing users are updated in place (password is
 * left untouched), so it is safe to re-run with:  npx prisma db seed
 *
 * The people below are fictional. Rename, deactivate or replace them from
 * Admin › Users once real accounts exist.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Role } from "../src/generated/prisma/client";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const STARTER_PASSWORD = "MapHub2026!";

const people: { name: string; username: string; email: string; role: Role; jobTitle: string }[] = [
  { name: "Amara Okafor", username: "admin", email: "admin@map-hub.test", role: "ADMIN", jobTitle: "Programme Manager (Hub owner)" },
  { name: "Daniel Reyes", username: "daniel.reyes", email: "daniel.reyes@map-hub.test", role: "MEMBER", jobTitle: "Geospatial Data Scientist" },
  { name: "Priya Natarajan", username: "researcher", email: "researcher@map-hub.test", role: "MEMBER", jobTitle: "Research Software Engineer" },
  { name: "Tom Whitfield", username: "tom.whitfield", email: "tom.whitfield@map-hub.test", role: "MEMBER", jobTitle: "Epidemiological Modeller" },
  { name: "Grace Mwangi", username: "grace.mwangi", email: "grace.mwangi@map-hub.test", role: "MEMBER", jobTitle: "Vector Biologist" },
  { name: "Prof. Helen Carter", username: "reviewer", email: "reviewer@map-hub.test", role: "REVIEWER", jobTitle: "Director" },
  { name: "Dr. Samuel Osei", username: "samuel.osei", email: "samuel.osei@map-hub.test", role: "REVIEWER", jobTitle: "Head of Policy & Partnerships" },
  { name: "Dr. Lin Zhao", username: "lin.zhao", email: "lin.zhao@map-hub.test", role: "REVIEWER", jobTitle: "Senior Advisor, Health Metrics" },
];

async function main() {
  console.log("Creating users…");
  const passwordHash = await bcrypt.hash(STARTER_PASSWORD, 10);
  for (const p of people) {
    await db.user.upsert({
      where: { email: p.email },
      update: { name: p.name, username: p.username, role: p.role, jobTitle: p.jobTitle },
      create: { ...p, passwordHash },
    });
  }
  console.log("Seed complete:", { users: await db.user.count(), projects: await db.project.count() });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
