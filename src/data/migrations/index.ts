/** Versions registered with the Rust SQL plugin. `openDatabase` checks that each one applied. */
export const MIGRATIONS = [
  { version: 1, file: "001_init.sql", description: "init" },
  { version: 2, file: "002_budget_target.sql", description: "budget target" },
] as const;
