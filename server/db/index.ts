import "server-only";
import postgres from "postgres";
// Server-only database access. No queries/migrations run until an API request.
// Supabase Data API roles lack grants in the existing project; this backend
// enforces ownership/visibility itself using the verified Supabase Auth identity.
const globalDb = globalThis as unknown as {
  ratefolioDb?: ReturnType<typeof postgres>;
};
export const db =
  globalDb.ratefolioDb ??
  postgres(process.env.DATABASE_URL || "", {
    prepare: false,
    max: 5,
    connect_timeout: 10,
    idle_timeout: 20,
  });
if (process.env.NODE_ENV !== "production") globalDb.ratefolioDb = db;
