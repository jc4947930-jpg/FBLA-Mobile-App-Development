use super::validate::{ValidationIssue, is_real_date, issue};

pub const END_NOT_AFTER_START: &str = "End time must be after the start time";

pub struct ActivityCheck {
    pub day: String,
    pub start_time: String,
    pub end_time: String,
    pub trip_start: String,
    pub trip_end: String,
}

/// Same calendar day only. An end time that is not later is rejected instead of treated as overnight.
pub fn validate_activity(input: &ActivityCheck) -> Vec<ValidationIssue> {
    let mut issues = Vec::new();
    if !is_real_date(&input.day) {
        issues.push(issue("day", "invalid_date", "Enter a real date"));
    }
    let start_ok = is_clock(&input.start_time);
    let end_ok = is_clock(&input.end_time);
    if !start_ok {
        issues.push(issue("startTime", "invalid_time", "Use HH:mm"));
    }
    if !end_ok {
        issues.push(issue("endTime", "invalid_time", "Use HH:mm"));
    }
    if start_ok && end_ok && input.end_time <= input.start_time {
        issues.push(issue("endTime", "not_after_start", END_NOT_AFTER_START));
    }
    if is_real_date(&input.day) {
        let trip_ok = is_real_date(&input.trip_start)
            && is_real_date(&input.trip_end)
            && input.trip_end >= input.trip_start;
        if !trip_ok {
            issues.push(issue("day", "trip_dates", "Trip dates are not usable"));
        } else if input.day < input.trip_start || input.day > input.trip_end {
            issues.push(issue(
                "day",
                "outside_trip",
                &format!("Pick a day from {} to {}", input.trip_start, input.trip_end),
            ));
        }
    }
    issues
}

fn is_clock(value: &str) -> bool {
    let Some((hour, minute)) = value.split_once(':') else {
        return false;
    };
    if hour.len() != 2 || minute.len() != 2 {
        return false;
    }
    if !hour.chars().all(|c| c.is_ascii_digit()) || !minute.chars().all(|c| c.is_ascii_digit()) {
        return false;
    }
    let Ok(hour) = hour.parse::<u16>() else {
        return false;
    };
    let Ok(minute) = minute.parse::<u16>() else {
        return false;
    };
    hour <= 23 && minute <= 59
}

#[cfg(test)]
mod tests {
    use super::{ActivityCheck, END_NOT_AFTER_START, validate_activity};

    fn check(
        day: &str,
        start: &str,
        end: &str,
        trip_start: &str,
        trip_end: &str,
    ) -> Vec<super::ValidationIssue> {
        validate_activity(&ActivityCheck {
            day: day.to_string(),
            start_time: start.to_string(),
            end_time: end.to_string(),
            trip_start: trip_start.to_string(),
            trip_end: trip_end.to_string(),
        })
    }

    #[test]
    fn accepts_a_time_inside_the_trip() {
        assert!(check("2027-03-15", "09:00", "11:00", "2027-03-15", "2027-03-17").is_empty());
        assert!(check("2027-03-17", "13:00", "15:00", "2027-03-15", "2027-03-17").is_empty());
    }

    #[test]
    fn rejects_an_end_that_is_not_later() {
        let equal = check("2027-03-16", "10:00", "10:00", "2027-03-15", "2027-03-17");
        assert_eq!(equal.len(), 1);
        assert_eq!(equal[0].field, "endTime");
        assert_eq!(equal[0].code, "not_after_start");
        assert_eq!(equal[0].message, END_NOT_AFTER_START);
        let before = check("2027-03-16", "15:00", "10:00", "2027-03-15", "2027-03-17");
        assert_eq!(before[0].message, END_NOT_AFTER_START);
    }

    #[test]
    fn rejects_a_day_outside_the_trip() {
        let before = check("2027-03-14", "09:00", "10:00", "2027-03-15", "2027-03-17");
        assert_eq!(before.len(), 1);
        assert_eq!(before[0].field, "day");
        assert_eq!(before[0].code, "outside_trip");
        assert_eq!(
            before[0].message,
            "Pick a day from 2027-03-15 to 2027-03-17"
        );
        let after = check("2027-03-18", "09:00", "10:00", "2027-03-15", "2027-03-17");
        assert_eq!(after[0].code, "outside_trip");
    }

    #[test]
    fn reports_the_day_and_the_end_time_together() {
        let issues = check("2027-03-14", "15:00", "10:00", "2027-03-15", "2027-03-17");
        assert_eq!(issues.len(), 2);
        assert_eq!(issues[0].field, "endTime");
        assert_eq!(issues[1].field, "day");
    }

    #[test]
    fn rejects_a_bad_clock_without_also_saying_the_order_is_wrong() {
        let issues = check("2027-03-16", "25:00", "10:00", "2027-03-15", "2027-03-17");
        assert_eq!(issues.len(), 1);
        assert_eq!(issues[0].field, "startTime");
        assert_eq!(issues[0].code, "invalid_time");
        assert_eq!(issues[0].message, "Use HH:mm");
    }

    #[test]
    fn rejects_an_impossible_day() {
        let issues = check("2027-02-31", "09:00", "10:00", "2027-03-15", "2027-03-17");
        assert_eq!(issues.len(), 1);
        assert_eq!(issues[0].field, "day");
        assert_eq!(issues[0].code, "invalid_date");
        assert!(check("2024-02-29", "09:00", "10:00", "2024-02-01", "2024-02-29").is_empty());
        assert_eq!(
            check("1900-02-29", "09:00", "10:00", "1900-02-01", "1900-03-01")[0].code,
            "invalid_date"
        );
    }

    #[test]
    fn rejects_unusable_trip_dates() {
        let issues = check("2027-03-16", "09:00", "10:00", "2027-03-20", "2027-03-10");
        assert_eq!(issues[0].field, "day");
        assert_eq!(issues[0].code, "trip_dates");
        assert_eq!(issues[0].message, "Trip dates are not usable");
    }
}
