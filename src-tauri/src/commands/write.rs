use tauri::State;
use tauri_plugin_sql::{DbInstances, DbPool};

use crate::db_write::{SqlStatement, write_statements};
use crate::DATABASE_PATH;

/// plugin-sql runs each JavaScript `execute` on a pooled connection, so BEGIN and
/// COMMIT would not wrap the expense and its shares. This holds one sqlx transaction
/// on the pool the plugin already opened.
#[tauri::command]
pub async fn write_transaction(
    instances: State<'_, DbInstances>,
    statements: Vec<SqlStatement>,
) -> Result<(), String> {
    let pool = {
        let guard = instances.0.read().await;
        let Some(DbPool::Sqlite(pool)) = guard.get(DATABASE_PATH) else {
            return Err("Database is not open".to_string());
        };
        pool.clone()
    };
    write_statements(&pool, &statements).await
}
