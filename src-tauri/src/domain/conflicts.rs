use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ActivitySpan {
    pub id: String,
    pub day: String,
    pub start_time: String,
    pub end_time: String,
}

#[derive(Debug, Clone, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Attendance {
    pub activity_id: String,
    pub member_id: String,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Conflict {
    pub activity_id: String,
    pub other_activity_id: String,
    pub day: String,
    pub member_ids: Vec<String>,
    pub overlap_minutes: u32,
}

struct Window<'a> {
    activity: &'a ActivitySpan,
    start: u16,
    end: u16,
}

/// Overlap is a shared open interval. 10:00–11:00 and 11:00–12:00 touch, so they are not conflicts.
pub fn find_conflicts(activities: &[ActivitySpan], attendees: &[Attendance]) -> Vec<Conflict> {
    let mut members: BTreeMap<&str, BTreeSet<&str>> = BTreeMap::new();
    for attendee in attendees {
        members
            .entry(attendee.activity_id.as_str())
            .or_default()
            .insert(attendee.member_id.as_str());
    }
    let windows: Vec<Window> = activities.iter().filter_map(window).collect();
    let mut conflicts = Vec::new();
    for left_index in 0..windows.len() {
        for right in windows.iter().skip(left_index + 1) {
            let left = &windows[left_index];
            if left.activity.id == right.activity.id || left.activity.day != right.activity.day {
                continue;
            }
            let start = left.start.max(right.start);
            let end = left.end.min(right.end);
            if start >= end {
                continue;
            }
            let empty = BTreeSet::new();
            let left_members = members.get(left.activity.id.as_str()).unwrap_or(&empty);
            let right_members = members.get(right.activity.id.as_str()).unwrap_or(&empty);
            let member_ids: Vec<String> = left_members
                .intersection(right_members)
                .map(|member| (*member).to_string())
                .collect();
            if member_ids.is_empty() {
                continue;
            }
            let (first, second) = if left.activity.id <= right.activity.id {
                (left, right)
            } else {
                (right, left)
            };
            conflicts.push(Conflict {
                activity_id: first.activity.id.clone(),
                other_activity_id: second.activity.id.clone(),
                day: first.activity.day.clone(),
                member_ids,
                overlap_minutes: u32::from(end - start),
            });
        }
    }
    conflicts.sort_by(|left, right| {
        (&left.day, &left.activity_id, &left.other_activity_id).cmp(&(
            &right.day,
            &right.activity_id,
            &right.other_activity_id,
        ))
    });
    conflicts
}

fn window(activity: &ActivitySpan) -> Option<Window<'_>> {
    let start = minutes(&activity.start_time)?;
    let end = minutes(&activity.end_time)?;
    if start >= end {
        return None;
    }
    Some(Window {
        activity,
        start,
        end,
    })
}

fn minutes(value: &str) -> Option<u16> {
    let (hour, minute) = value.split_once(':')?;
    if hour.len() != 2 || minute.len() != 2 {
        return None;
    }
    if !hour.chars().all(|c| c.is_ascii_digit()) || !minute.chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    let hour: u16 = hour.parse().ok()?;
    let minute: u16 = minute.parse().ok()?;
    if hour > 23 || minute > 59 {
        return None;
    }
    Some(hour * 60 + minute)
}

#[cfg(test)]
mod tests {
    use super::{ActivitySpan, Attendance, find_conflicts};

    fn span(id: &str, day: &str, start: &str, end: &str) -> ActivitySpan {
        ActivitySpan {
            id: id.to_string(),
            day: day.to_string(),
            start_time: start.to_string(),
            end_time: end.to_string(),
        }
    }

    fn attend(activity: &str, member: &str) -> Attendance {
        Attendance {
            activity_id: activity.to_string(),
            member_id: member.to_string(),
        }
    }

    fn demo() -> (Vec<ActivitySpan>, Vec<Attendance>) {
        let rows = [
            (
                "gog",
                "2027-03-15",
                "09:00",
                "11:00",
                &["alex", "sam", "jordan", "riley"][..],
            ),
            (
                "lunch",
                "2027-03-15",
                "12:00",
                "13:30",
                &["alex", "sam", "jordan", "riley"][..],
            ),
            ("cave", "2027-03-15", "15:00", "17:00", &["alex", "sam"][..]),
            (
                "pikes",
                "2027-03-16",
                "10:00",
                "12:00",
                &["jordan", "riley"][..],
            ),
            (
                "incline",
                "2027-03-16",
                "11:00",
                "12:30",
                &["jordan", "alex"][..],
            ),
            (
                "city",
                "2027-03-16",
                "14:00",
                "16:00",
                &["alex", "sam", "jordan", "riley"][..],
            ),
            (
                "falls",
                "2027-03-17",
                "09:30",
                "11:30",
                &["sam", "riley"][..],
            ),
            (
                "pack",
                "2027-03-17",
                "13:00",
                "15:00",
                &["alex", "sam", "jordan", "riley"][..],
            ),
        ];
        let mut activities = Vec::new();
        let mut attendees = Vec::new();
        for (id, day, start, end, who) in rows {
            activities.push(span(id, day, start, end));
            for member in who {
                attendees.push(attend(id, member));
            }
        }
        (activities, attendees)
    }

    #[test]
    fn colorado_demo_has_exactly_one_conflict() {
        let (activities, attendees) = demo();
        let found = find_conflicts(&activities, &attendees);
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].day, "2027-03-16");
        assert_eq!(found[0].overlap_minutes, 60);
        assert_eq!(found[0].member_ids, vec!["jordan".to_string()]);
        assert!(found[0].activity_id == "incline" || found[0].activity_id == "pikes");
        assert!(found[0].other_activity_id == "incline" || found[0].other_activity_id == "pikes");
    }

    #[test]
    fn touching_boundary_is_not_a_conflict() {
        let activities = vec![
            span("a", "2027-03-15", "09:00", "11:00"),
            span("b", "2027-03-15", "11:00", "12:00"),
        ];
        let attendees = vec![attend("a", "jordan"), attend("b", "jordan")];
        assert!(find_conflicts(&activities, &attendees).is_empty());
    }

    #[test]
    fn one_shared_person_among_many() {
        let activities = vec![
            span("a", "2027-03-16", "10:00", "12:00"),
            span("b", "2027-03-16", "11:00", "13:00"),
        ];
        let attendees = vec![
            attend("a", "riley"),
            attend("a", "jordan"),
            attend("b", "alex"),
            attend("b", "jordan"),
        ];
        let found = find_conflicts(&activities, &attendees);
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].member_ids, vec!["jordan".to_string()]);
        assert_eq!(found[0].overlap_minutes, 60);
    }

    #[test]
    fn two_shared_people_stay_on_one_pair() {
        let activities = vec![
            span("b", "2027-03-16", "10:00", "12:00"),
            span("a", "2027-03-16", "11:00", "12:00"),
        ];
        let attendees = vec![
            attend("b", "jordan"),
            attend("b", "alex"),
            attend("a", "alex"),
            attend("a", "jordan"),
            attend("a", "riley"),
        ];
        let found = find_conflicts(&activities, &attendees);
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].activity_id, "a");
        assert_eq!(found[0].other_activity_id, "b");
        assert_eq!(
            found[0].member_ids,
            vec!["alex".to_string(), "jordan".to_string()]
        );
        assert_eq!(found[0].overlap_minutes, 60);
    }

    #[test]
    fn overlap_without_a_shared_person_is_not_a_conflict() {
        let activities = vec![
            span("a", "2027-03-16", "10:00", "12:00"),
            span("b", "2027-03-16", "11:00", "12:00"),
        ];
        let attendees = vec![attend("a", "riley"), attend("b", "alex")];
        assert!(find_conflicts(&activities, &attendees).is_empty());
    }

    #[test]
    fn different_days_are_not_conflicts() {
        let activities = vec![
            span("a", "2027-03-15", "10:00", "12:00"),
            span("b", "2027-03-16", "10:00", "12:00"),
        ];
        let attendees = vec![attend("a", "jordan"), attend("b", "jordan")];
        assert!(find_conflicts(&activities, &attendees).is_empty());
    }

    #[test]
    fn contained_range_counts_the_inner_minutes() {
        let activities = vec![
            span("a", "2027-03-16", "10:00", "14:00"),
            span("b", "2027-03-16", "11:00", "11:30"),
        ];
        let attendees = vec![attend("a", "sam"), attend("b", "sam")];
        let found = find_conflicts(&activities, &attendees);
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].overlap_minutes, 30);
    }

    #[test]
    fn one_minute_overlap_counts() {
        let activities = vec![
            span("a", "2027-03-16", "10:00", "10:30"),
            span("b", "2027-03-16", "10:29", "11:00"),
        ];
        let attendees = vec![attend("a", "sam"), attend("b", "sam")];
        assert_eq!(
            find_conflicts(&activities, &attendees)[0].overlap_minutes,
            1
        );
    }

    #[test]
    fn three_mutual_overlaps_make_three_pairs() {
        let activities = vec![
            span("c", "2027-03-16", "12:00", "15:00"),
            span("a", "2027-03-16", "10:00", "13:00"),
            span("b", "2027-03-16", "11:00", "14:00"),
        ];
        let attendees = vec![attend("a", "sam"), attend("b", "sam"), attend("c", "sam")];
        let found = find_conflicts(&activities, &attendees);
        assert_eq!(found.len(), 3);
        assert_eq!(found[0].activity_id, "a");
        assert_eq!(found[0].other_activity_id, "b");
        assert_eq!(found[0].overlap_minutes, 120);
        assert_eq!(found[1].overlap_minutes, 60);
        assert_eq!(found[2].activity_id, "b");
        assert_eq!(found[2].other_activity_id, "c");
    }

    #[test]
    fn a_range_that_does_not_move_forward_is_ignored() {
        let activities = vec![
            span("a", "2027-03-16", "12:00", "10:00"),
            span("b", "2027-03-16", "09:00", "13:00"),
        ];
        let attendees = vec![attend("a", "sam"), attend("b", "sam")];
        assert!(find_conflicts(&activities, &attendees).is_empty());
    }

    #[test]
    fn duplicate_attendance_rows_do_not_repeat_a_person() {
        let activities = vec![
            span("a", "2027-03-16", "10:00", "12:00"),
            span("b", "2027-03-16", "11:00", "12:00"),
        ];
        let attendees = vec![
            attend("a", "jordan"),
            attend("a", "jordan"),
            attend("b", "jordan"),
        ];
        let found = find_conflicts(&activities, &attendees);
        assert_eq!(found[0].member_ids, vec!["jordan".to_string()]);
    }

    #[test]
    fn empty_input_has_no_conflicts() {
        assert!(find_conflicts(&[], &[]).is_empty());
    }
}
