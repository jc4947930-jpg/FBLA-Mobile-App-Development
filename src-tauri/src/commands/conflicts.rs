use crate::domain::conflicts::{ActivitySpan, Attendance, Conflict, find_conflicts as detect};

#[tauri::command]
pub fn find_conflicts(activities: Vec<ActivitySpan>, attendees: Vec<Attendance>) -> Vec<Conflict> {
    detect(&activities, &attendees)
}
