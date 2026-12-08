import "dotenv/config";
import { scryptSync, randomBytes } from "node:crypto";
import { pool } from "../src/server/db";
import { ensureSchema } from "../src/server/schema";

async function main() {
  await ensureSchema();
  const email = process.env.STAFF_EMAIL;
  const password = process.env.STAFF_PASSWORD;
  if (email && password) {
    const salt = randomBytes(16).toString("hex");
    const hash = `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
    await pool.query(
      `INSERT INTO staff (email, password_hash) VALUES ($1, $2)
       ON CONFLICT (email) DO NOTHING`,
      [email.toLowerCase(), hash],
    );
    console.log(`Staff account ready: ${email.toLowerCase()}`);
  } else {
    console.log("Schema ready. Set STAFF_EMAIL and STAFF_PASSWORD, then rerun db:init to create a staff account.");
  }
  await pool.end();
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
