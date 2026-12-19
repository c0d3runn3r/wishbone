// Background jobs (pg-boss on the same Postgres): AI sweep, AI runs, release version checks.
import { PgBoss } from "pg-boss";

const boss = new PgBoss(process.env.DATABASE_URL!);

async function main() {
  await boss.start();
  for (const q of ["ai.sweep", "ai.run", "release.version-check"]) await boss.createQueue(q);
  await boss.work("ai.sweep", async () => { /* every few minutes: queue research/evaluate for due requests */ });
  await boss.work("ai.run", async ([job]) => { console.log("TODO ai.run", job.data); });
  await boss.work("release.version-check", async () => { /* poll products.version_check_url; mark releases live → shipped */ });
  await boss.schedule("ai.sweep", "*/5 * * * *");
  await boss.schedule("release.version-check", "*/10 * * * *");
}
main();
