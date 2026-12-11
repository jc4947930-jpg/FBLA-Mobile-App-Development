use serde::Deserialize;
use serde_json::Value;
use sqlx::SqlitePool;

/// One statement inside the expense transaction. Cents are integers, not JSON floats,
/// so a cent cannot appear or disappear in the binding.
#[derive(Debug, Deserialize)]
#[serde(untagged)]
pub enum SqlParam {
    Int(i64),
    Text(String),
    Other(Value),
}

#[derive(Debug, Deserialize)]
pub struct SqlStatement {
    pub sql: String,
    pub params: Vec<SqlParam>,
}

pub async fn write_statements(pool: &SqlitePool, statements: &[SqlStatement]) -> Result<(), String> {
    let mut tx = pool.begin().await.map_err(|error| error.to_string())?;
    for statement in statements {
        // The statement text is written by our repository. Amounts and names are bound, not pasted in.
        let mut query = sqlx::query(sqlx::AssertSqlSafe(statement.sql.as_str()));
        for param in &statement.params {
            query = match param {
                SqlParam::Int(value) => query.bind(*value),
                SqlParam::Text(value) => query.bind(value.clone()),
                SqlParam::Other(value) if value.is_null() => query.bind(None::<i64>),
                SqlParam::Other(_) => {
                    return Err("Only text, integers, and null can be saved".to_string());
                }
            };
        }
        query.execute(&mut *tx).await.map_err(|error| error.to_string())?;
    }
    tx.commit().await.map_err(|error| error.to_string())?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{SqlParam, SqlStatement, write_statements};
    use sqlx::SqlitePool;
    use sqlx::sqlite::{SqliteConnectOptions, SqlitePoolOptions};

    async fn pool() -> (std::path::PathBuf, SqlitePool) {
        let nanos = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .expect("clock")
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("tagalong-phase5-{}-{nanos}", std::process::id()));
        std::fs::create_dir_all(&dir).expect("temp dir");
        let path = dir.join("tagalong.db");
        let options = SqliteConnectOptions::new().filename(&path).create_if_missing(true);
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect_with(options)
            .await
            .expect("open");
        sqlx::raw_sql(include_str!("../../src/data/migrations/001_init.sql"))
            .execute(&pool)
            .await
            .expect("schema");
        sqlx::query(
            "INSERT INTO trips (
                id, name, destination, start_date, end_date, currency, status, invite_code,
                cover_emoji, created_at, updated_at, deleted_at, dirty
             ) VALUES ('trip', 'Canyon', 'CO', '2027-03-15', '2027-03-17', 'USD', 'planning', 'PEAK27', 'x', 't', 't', NULL, 1)",
        )
        .execute(&pool)
        .await
        .expect("trip");
        sqlx::query(
            "INSERT INTO members (
                id, trip_id, display_name, role, color_token, is_me, created_at, updated_at, deleted_at, dirty
             ) VALUES ('alex', 'trip', 'Alex', 'organizer', 'teal', 1, 't', 't', NULL, 1)",
        )
        .execute(&pool)
        .await
        .expect("member");
        (dir, pool)
    }

    fn expense_insert(id: &str) -> SqlStatement {
        SqlStatement {
            sql: "INSERT INTO expenses (
                    id, trip_id, title, amount_cents, currency, paid_by_member_id, expense_date, category, split_mode,
                    created_at, updated_at, deleted_at, dirty
                  ) VALUES ($1, 'trip', 'Lunch', 100, 'USD', 'alex', '2027-03-15', 'Food', 'equal', 't', 't', NULL, 1)"
                .to_string(),
            params: vec![SqlParam::Text(id.to_string())],
        }
    }

    #[tokio::test]
    async fn expense_and_shares_commit_together() {
        let (dir, pool) = pool().await;
        let saved = write_statements(
            &pool,
            &[
                expense_insert("e1"),
                SqlStatement {
                    sql: "INSERT INTO expense_shares (
                            expense_id, member_id, share_cents, created_at, updated_at, deleted_at, dirty
                          ) VALUES ('e1', 'alex', $1, 't', 't', $2, 1)"
                        .to_string(),
                    params: vec![SqlParam::Int(100), SqlParam::Other(serde_json::Value::Null)],
                },
            ],
        )
        .await;
        assert!(saved.is_ok(), "{saved:?}");
        let expenses: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM expenses")
            .fetch_one(&pool)
            .await
            .expect("count");
        let shares: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM expense_shares")
            .fetch_one(&pool)
            .await
            .expect("shares");
        assert_eq!(expenses.0, 1);
        assert_eq!(shares.0, 1);
        pool.close().await;
        let _ = std::fs::remove_dir_all(dir);
    }

    #[tokio::test]
    async fn expense_and_shares_roll_back_together() {
        let (dir, pool) = pool().await;
        let saved = write_statements(&pool, &[expense_insert("e1"), expense_insert("e1")]).await;
        assert!(saved.is_err());
        let expenses: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM expenses")
            .fetch_one(&pool)
            .await
            .expect("count");
        assert_eq!(expenses.0, 0);
        pool.close().await;
        let _ = std::fs::remove_dir_all(dir);
    }
}
