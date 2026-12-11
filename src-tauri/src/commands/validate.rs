use crate::domain::validate::{ValidationIssue, validate_trip as check_trip};

#[tauri::command]
pub fn validate_trip(start_date: String, end_date: String) -> Vec<ValidationIssue> {
    check_trip(&start_date, &end_date)
}
