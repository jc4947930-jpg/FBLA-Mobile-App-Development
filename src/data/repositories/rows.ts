import type { SyncMeta } from "../../domain";

export type Clock = () => string;

export function systemClock(): string {
  return new Date().toISOString();
}

export function stampNew(now: string): SyncMeta {
  return { createdAt: now, updatedAt: now, deletedAt: null, dirty: true };
}

export function touch<T extends SyncMeta>(row: T, now: string): T {
  return { ...row, updatedAt: now, dirty: true };
}

export function stampDelete<T extends SyncMeta>(row: T, now: string): T {
  return { ...row, deletedAt: now, updatedAt: now, dirty: true };
}

export class NotFoundError extends Error {
  constructor(entity: string, id: string) {
    super(`${entity} not found: ${id}`);
    this.name = "NotFoundError";
  }
}

export function onlyDefined<T extends object>(patch: T): Partial<T> {
  const next: Partial<T> = {};
  for (const key of Object.keys(patch) as Array<keyof T>) {
    if (patch[key] !== undefined) next[key] = patch[key];
  }
  return next;
}

export function unique(ids: string[]): string[] {
  return [...new Set(ids)];
}

export function alive<T extends SyncMeta>(rows: T[]): T[] {
  return rows.filter((row) => row.deletedAt === null);
}

export function requireAlive<T extends SyncMeta & { id: string }>(
  rows: T[],
  id: string,
  entity: string,
): T {
  const row = rows.find((item) => item.id === id && item.deletedAt === null);
  if (!row) throw new NotFoundError(entity, id);
  return row;
}

export function writeBack<T extends { id: string }>(rows: T[], next: T): void {
  const index = rows.findIndex((row) => row.id === next.id);
  if (index < 0) throw new NotFoundError("row", next.id);
  rows[index] = next;
}
