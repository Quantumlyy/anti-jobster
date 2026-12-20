import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";

export interface Sql {
  query<Row extends object>(query: string, params?: unknown[]): Promise<{ rows: Row[] }>;
}

const cache = globalThis as typeof globalThis & {
  jobsterPool?: Pool;
  jobsterPreview?: Promise<PGlite>;
};

export async function createPreview() {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite();
  await db.exec(await readFile(join(process.cwd(), "db/001_jobster.sql"), "utf8"));
  return db;
}

export async function transaction<T>(demo: boolean, work: (sql: Sql) => Promise<T>) {
  if (demo) {
    const db = await (cache.jobsterPreview ??= createPreview());
    return db.transaction(work);
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is missing.");
  const pool = cache.jobsterPool ??= new Pool({ connectionString, max: 4, connectionTimeoutMillis: 10000 });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
