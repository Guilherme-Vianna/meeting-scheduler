// Creates the first user: npm run create-user -- email password "Full Name"
import { randomBytes, scryptSync } from "node:crypto";
import postgres from "postgres";

const [email, password, name] = process.argv.slice(2);
const sql = postgres(process.env.DATABASE_URL);
const salt = randomBytes(16).toString("hex");
const hash = `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
await sql`insert into users (name, email, password_hash) values (${name}, ${email.toLowerCase()}, ${hash}) on conflict do nothing`;
await sql.end();
