use std::fs;
use std::time::{SystemTime, UNIX_EPOCH};

use sqlx::sqlite::{SqliteConnectOptions, SqlitePoolOptions};

/// The same `001_init.sql` the plugin runs. Reopening the file is the restart check
/// we can do without a device: the rows are in the database, not in process memory.
#[tokio::test]
async fn migration_rows_survive_reopen() {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .expect("clock")
        .as_nanos();
    let dir = std::env::temp_dir().join(format!("tagalong-phase2-{}-{nanos}", std::process::id()));
    fs::create_dir_all(&dir).expect("temp dir");
    let path = dir.join("tagalong.db");
    let options = SqliteConnectOptions::new()
        .filename(&path)
        .create_if_missing(true);

    let sql = include_str!("../../src/data/migrations/001_init.sql");
    {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect_with(options.clone())
            .await
            .expect("open");
        sqlx::raw_sql(sql).execute(&pool).await.expect("migrate");
        sqlx::query(
            "INSERT INTO trips (
                id, name, destination, start_date, end_date, currency, status, invite_code,
                cover_emoji, created_at, updated_at, deleted_at, dirty
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, NULL, 1)",
        )
        .bind("trip-1")
        .bind("Colorado Spring Break")
        .bind("Colorado Springs, CO")
        .bind("2027-03-15")
        .bind("2027-03-17")
        .bind("USD")
        .bind("planning")
        .bind("PEAK27")
        .bind("mountain")
        .bind("2027-01-01T00:00:00Z")
        .bind("2027-01-01T00:00:00Z")
        .execute(&pool)
        .await
        .expect("insert");
        pool.close().await;
    }

    {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect_with(options)
            .await
            .expect("reopen");
        let name: (String,) = sqlx::query_as("SELECT name FROM trips WHERE id = ?1")
            .bind("trip-1")
            .fetch_one(&pool)
            .await
            .expect("read");
        assert_eq!(name.0, "Colorado Spring Break");
        let tables: (i64,) = sqlx::query_as(
            "SELECT COUNT(*) FROM sqlite_schema WHERE type = 'table' AND name = 'expenses'",
        )
        .fetch_one(&pool)
        .await
        .expect("schema");
        assert_eq!(tables.0, 1);
        pool.close().await;
    }

    let _ = fs::remove_dir_all(dir);
}
