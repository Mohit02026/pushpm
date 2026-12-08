// Removes users left behind by an interrupted run (cascade deletes their personas and data).
// Run: npx tsx tests/e2e/cleanup.ts
import "./env";
import { prisma } from "@/lib/prisma";

prisma.user
  .deleteMany({ where: { email: { startsWith: "e2e-", endsWith: "@example.com" } } })
  .then((r) => process.stdout.write(`removed ${r.count} e2e users\n`))
  .finally(() => prisma.$disconnect());
