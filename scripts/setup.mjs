// Creates the tables and the first user: npm run setup -- email password
import { randomBytes, scryptSync } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";

const [email, password] = process.argv.slice(2);
const sql = postgres(process.env.DATABASE_URL);
await sql.unsafe(readFileSync(new URL("schema.sql", import.meta.url), "utf8"));
if (email && password) {
  const salt = randomBytes(16).toString("hex");
  const hash = `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
  await sql`insert into users (email, password_hash) values (${email.toLowerCase()}, ${hash}) on conflict do nothing`;
}
await sql.end();
