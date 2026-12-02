// Neon Postgres over HTTP, with an idempotent schema bootstrap memoised per instance. Server only.
import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

type Sql = NeonQueryFunction<false, false>;

let client: Sql | null = null;
let schema: Promise<void> | null = null;

export function dbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

function raw(): Sql {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("db_not_configured");
    client = neon(url);
  }
  return client;
}

const DDL = [
  `CREATE TABLE IF NOT EXISTS rooms (
     code text PRIMARY KEY,
     host_token_hash text NOT NULL,
     host_name text NOT NULL,
     twin jsonb NOT NULL,
     created_at timestamptz NOT NULL DEFAULT now(),
     expires_at timestamptz NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS rooms_expires_idx ON rooms (expires_at)`,
  `ALTER TABLE rooms ADD COLUMN IF NOT EXISTS guest_name text`,
  `CREATE TABLE IF NOT EXISTS rounds (
     code text NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
     n int NOT NULL,
     asker text NOT NULL,
     question text NOT NULL,
     asked_at timestamptz NOT NULL DEFAULT now(),
     human_answer text,
     twin_answer text,
     human_index smallint,
     guess smallint,
     PRIMARY KEY (code, n)
   )`,
  `ALTER TABLE rounds ADD COLUMN IF NOT EXISTS asker_token_hash text`,
  `CREATE TABLE IF NOT EXISTS hits (
     key text PRIMARY KEY,
     count int NOT NULL,
     window_end timestamptz NOT NULL
   )`,
];

/** The SQL client, after making sure the tables exist. Throws if the DB is unreachable. */
export async function db(): Promise<Sql> {
  const sql = raw();
  if (!schema) {
    schema = (async () => {
      for (const stmt of DDL) await sql.query(stmt);
    })();
    schema.catch(() => {
      schema = null; // retry on next call
    });
  }
  await schema;
  return sql;
}

/** Quick connectivity probe for /api/health. */
export async function dbHealthy(timeoutMs = 4000): Promise<boolean> {
  if (!dbConfigured()) return false;
  try {
    await Promise.race([
      db().then((sql) => sql`SELECT 1`),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), timeoutMs)),
    ]);
    return true;
  } catch {
    return false;
  }
}
