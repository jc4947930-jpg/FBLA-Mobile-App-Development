mod commands;
mod db_write;
mod domain;

use commands::activity::validate_activity;
use commands::budget::{allocate_shares, settle_up, validate_expense};
use commands::conflicts::find_conflicts;
use commands::validate::validate_trip;
use commands::write::write_transaction;
use tauri_plugin_sql::{Builder, Migration, MigrationKind};

pub(crate) const DATABASE_PATH: &str = "sqlite:tagalong.db";

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {name}! You've been greeted from Rust!")
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(
            Builder::new()
                .add_migrations(
                    DATABASE_PATH,
                    vec![
                        Migration {
                            version: 1,
                            description: "init",
                            sql: include_str!("../../src/data/migrations/001_init.sql"),
                            kind: MigrationKind::Up,
                        },
                        Migration {
                            version: 2,
                            description: "budget target",
                            sql: include_str!("../../src/data/migrations/002_budget_target.sql"),
                            kind: MigrationKind::Up,
                        },
                    ],
                )
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            greet,
            validate_trip,
            find_conflicts,
            validate_activity,
            validate_expense,
            allocate_shares,
            settle_up,
            write_transaction
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
