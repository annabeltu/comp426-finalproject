import { config } from "dotenv";
config({ path: [".env.local", ".env"], quiet: true });
import { defineConfig } from "drizzle-kit";

if (!process.env.DATABASE_URL) {
  throw new Error(
    "Set the server-only DATABASE_URL in .env before using Drizzle Kit.",
  );
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./server/db/schema.ts",
  out: "./supabase/migrations",
  // Keep Supabase-managed schemas (auth, storage, etc.) outside schema sync.
  schemaFilter: ["public"],
  tablesFilter: [
    "profiles",
    "media",
    "reviews",
    "lists",
    "list_items",
    "follows",
    "review_likes",
    "comments",
  ],
  dbCredentials: { url: process.env.DATABASE_URL },
  verbose: true,
});
