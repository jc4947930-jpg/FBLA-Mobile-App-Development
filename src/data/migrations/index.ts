/** Versions registered with the Rust SQL plugin. `openDatabase` checks that each one applied. */
export const MIGRATIONS = [{ version: 1, file: "001_init.sql", description: "init" }] as const;
