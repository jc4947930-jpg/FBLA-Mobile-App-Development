use crate::domain::activity::{ActivityCheck, validate_activity as check_activity};
use crate::domain::validate::ValidationIssue;

#[tauri::command]
pub fn validate_activity(
    day: String,
    start_time: String,
    end_time: String,
    trip_start: String,
    trip_end: String,
) -> Vec<ValidationIssue> {
    check_activity(&ActivityCheck {
        day,
        start_time,
        end_time,
        trip_start,
        trip_end,
    })
}
