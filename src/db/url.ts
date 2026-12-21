/** The hosted database, or null when the embedded local one is used. POSTGRES_URL is set by the Supabase integration. */
export function databaseUrl(): string | null {
  const raw = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!raw) return null;
  const url = new URL(raw);
  // Hints for other tools. The Postgres driver would send them to the server as settings.
  for (const k of ["supa", "pgbouncer"]) url.searchParams.delete(k);
  return url.toString();
}
