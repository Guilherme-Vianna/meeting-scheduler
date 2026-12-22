import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/data/schema.ts",
  casing: "snake_case",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
