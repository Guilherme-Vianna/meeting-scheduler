import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/db.ts",
  casing: "snake_case",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
