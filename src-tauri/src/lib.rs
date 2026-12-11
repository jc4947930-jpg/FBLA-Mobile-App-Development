mod commands;
mod domain;

use tauri_plugin_sql::{Builder, Migration, MigrationKind};

const DATABASE_PATH: &str = "sqlite:tagalong.db";

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {name}! You've been greeted from Rust!")
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(
            Builder::new()
                .add_migrations(
                    DATABASE_PATH,
                    vec![Migration {
                        version: 1,
                        description: "init",
                        sql: include_str!("../../src/data/migrations/001_init.sql"),
                        kind: MigrationKind::Up,
                    }],
                )
                .build(),
        )
        .invoke_handler(tauri::generate_handler![greet])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
