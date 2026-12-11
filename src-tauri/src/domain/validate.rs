use serde::Serialize;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ValidationIssue {
    pub field: String,
    pub code: String,
    pub message: String,
}

pub fn validate_trip(start_date: &str, end_date: &str) -> Vec<ValidationIssue> {
    let mut issues = Vec::new();
    if !is_real_date(start_date) {
        issues.push(issue("startDate", "invalid_date", "Enter a real date"));
    }
    if !is_real_date(end_date) {
        issues.push(issue("endDate", "invalid_date", "Enter a real date"));
    }
    // ISO dates of equal length sort in calendar order.
    if issues.is_empty() && end_date < start_date {
        issues.push(issue(
            "endDate",
            "end_before_start",
            "End date must be on or after the start date",
        ));
    }
    issues
}

pub(crate) fn issue(field: &str, code: &str, message: &str) -> ValidationIssue {
    ValidationIssue {
        field: field.to_string(),
        code: code.to_string(),
        message: message.to_string(),
    }
}

pub(crate) fn is_real_date(value: &str) -> bool {
    let bytes = value.as_bytes();
    if bytes.len() != 10 || bytes[4] != b'-' || bytes[7] != b'-' {
        return false;
    }
    if !bytes
        .iter()
        .enumerate()
        .all(|(index, byte)| index == 4 || index == 7 || byte.is_ascii_digit())
    {
        return false;
    }
    let Ok(year) = value[0..4].parse::<i32>() else {
        return false;
    };
    let Ok(month) = value[5..7].parse::<u32>() else {
        return false;
    };
    let Ok(day) = value[8..10].parse::<u32>() else {
        return false;
    };
    let Some(max_day) = days_in_month(year, month) else {
        return false;
    };
    year >= 1 && (1..=max_day).contains(&day)
}

fn days_in_month(year: i32, month: u32) -> Option<u32> {
    match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => Some(31),
        4 | 6 | 9 | 11 => Some(30),
        2 if is_leap(year) => Some(29),
        2 => Some(28),
        _ => None,
    }
}

fn is_leap(year: i32) -> bool {
    let by4 = year % 4 == 0;
    let by100 = year % 100 == 0;
    let by400 = year % 400 == 0;
    by4 && (!by100 || by400)
}

#[cfg(test)]
mod tests {
    use super::validate_trip;

    #[test]
    fn rejects_an_end_date_before_the_start() {
        let issues = validate_trip("2027-03-20", "2027-03-10");
        assert_eq!(issues.len(), 1);
        assert_eq!(issues[0].field, "endDate");
        assert_eq!(issues[0].code, "end_before_start");
        assert_eq!(
            issues[0].message,
            "End date must be on or after the start date"
        );
    }

    #[test]
    fn allows_a_same_day_trip() {
        assert!(validate_trip("2027-03-15", "2027-03-15").is_empty());
    }

    #[test]
    fn rejects_impossible_dates() {
        let issues = validate_trip("2027-02-31", "2023-02-29");
        assert_eq!(issues[0].field, "startDate");
        assert_eq!(issues[1].field, "endDate");
        assert!(validate_trip("2024-02-29", "2024-02-29").is_empty());
        assert!(validate_trip("2000-02-29", "2000-03-01").is_empty());
        assert!(!validate_trip("1900-02-29", "1900-03-01").is_empty());
    }
}
