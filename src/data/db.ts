import { MIGRATIONS } from "./migrations";
import type { SqlExecutor } from "./repositories/types";
import { fromPromise, type Result } from "../lib/result";

export const DATABASE_PATH = "sqlite:tagalong.db";

export interface AppliedMigration {
  version: number;
  description: string;
}

export interface AppDatabase extends SqlExecutor {
  migrations: AppliedMigration[];
}

let pending: Promise<Result<AppDatabase, string>> | null = null;

/**
 * Opens SQLite and reads `_sqlx_migrations`. The Rust plugin applies
 * `001_init.sql` inside `Database.load`, in a sqlx transaction, because the
 * JavaScript API cannot hold a transaction across pooled connections.
 */
export function openDatabase(): Promise<Result<AppDatabase, string>> {
  if (!pending) {
    pending = fromPromise(connect(), "Could not open the trip database.").then((result) => {
      if (!result.ok) pending = null;
      return result;
    });
  }
  return pending;
}

async function connect(): Promise<AppDatabase> {
  const { default: Database } = await import("@tauri-apps/plugin-sql");
  const db = await Database.load(DATABASE_PATH);
  const executor: SqlExecutor = {
    execute(sql, params) {
      return db.execute(sql, params ?? []);
    },
    select(sql, params) {
      return db.select<Array<Record<string, unknown>>>(sql, params ?? []);
    },
    async transact(statements) {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("write_transaction", { statements });
    },
  };
  const migrations = await appliedMigrations(executor);
  const applied = new Set(migrations.map((migration) => migration.version));
  const missing = MIGRATIONS.filter((migration) => !applied.has(migration.version));
  if (missing.length > 0) {
    throw new Error(`Missing migrations: ${missing.map((migration) => migration.file).join(", ")}`);
  }
  return { ...executor, migrations };
}

async function appliedMigrations(db: SqlExecutor): Promise<AppliedMigration[]> {
  const rows = await db.select(
    "SELECT version, description, success FROM _sqlx_migrations ORDER BY version",
  );
  const applied: AppliedMigration[] = [];
  for (const row of rows) {
    const success = row.success === true || row.success === 1;
    if (!success || typeof row.version !== "number" || typeof row.description !== "string") {
      continue;
    }
    applied.push({ version: row.version, description: row.description });
  }
  return applied;
}
