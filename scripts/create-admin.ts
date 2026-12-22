// Legt den ersten Plattform-Administrator (Super-Admin) an.
// Aufruf: ADMIN_EMAIL=... ADMIN_NAME="..." ADMIN_PASSWORD=... npm run admin:create
import { eq } from "drizzle-orm";
import { db, pool } from "../src/db/index";
import { users } from "../src/db/schema";
import { hashPassword } from "../src/lib/crypto";

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const fullName = (process.env.ADMIN_NAME ?? "").trim();
  const password = process.env.ADMIN_PASSWORD ?? "";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("ADMIN_EMAIL fehlt oder ist ungültig.");
  if (fullName.length < 2) throw new Error("ADMIN_NAME fehlt.");
  if (password.length < 12) throw new Error("ADMIN_PASSWORD muss mindestens 12 Zeichen lang sein.");

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing) throw new Error(`Ein Benutzer mit der Adresse ${email} existiert bereits.`);

  await db.insert(users).values({ email, fullName, passwordHash: hashPassword(password), isSuperAdmin: true });
  console.log(`Plattform-Administrator ${email} wurde angelegt.`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
