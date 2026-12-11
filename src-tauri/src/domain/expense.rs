use super::validate::{ValidationIssue, issue};

use serde::Deserialize;

#[derive(Debug, Clone, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ShareCheck {
    pub member_id: String,
    pub share_cents: i64,
}

#[derive(Debug, Clone, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ExpenseCheck {
    pub amount_cents: i64,
    pub paid_by_member_id: String,
    pub member_ids: Vec<String>,
    pub shares: Vec<ShareCheck>,
}

/// Shares must add to the amount with no rounding gap. The payer has to be on the trip.
pub fn validate_expense(check: &ExpenseCheck) -> Vec<ValidationIssue> {
    let mut issues = Vec::new();
    if check.amount_cents <= 0 {
        issues.push(issue(
            "amount",
            "amount_not_positive",
            "Enter an amount greater than zero",
        ));
    }
    if !check.member_ids.contains(&check.paid_by_member_id) {
        issues.push(issue(
            "paidByMemberId",
            "payer_not_member",
            "Choose a payer who is on this trip",
        ));
    }
    if let Some(share_issue) = share_issue(check) {
        issues.push(share_issue);
    }
    issues
}

fn share_issue(check: &ExpenseCheck) -> Option<ValidationIssue> {
    let mut seen = std::collections::BTreeSet::new();
    let mut sum = 0i64;
    for share in &check.shares {
        if share.share_cents < 0 {
            return Some(issue("shares", "share_negative", "A share cannot be negative"));
        }
        if !seen.insert(share.member_id.as_str()) {
            return Some(issue(
                "shares",
                "duplicate_share",
                "Each person can only have one share",
            ));
        }
        if !check.member_ids.contains(&share.member_id) {
            return Some(issue(
                "shares",
                "share_not_member",
                "Every share has to be a person on this trip",
            ));
        }
        sum = match sum.checked_add(share.share_cents) {
            Some(next) => next,
            None => {
                return Some(issue(
                    "shares",
                    "shares_not_exact",
                    "Shares must add up to the amount exactly",
                ));
            }
        };
    }
    if sum != check.amount_cents {
        return Some(issue(
            "shares",
            "shares_not_exact",
            "Shares must add up to the amount exactly",
        ));
    }
    None
}

#[cfg(test)]
mod tests {
    use super::{ExpenseCheck, ShareCheck, validate_expense};

    fn check(amount: i64, payer: &str, members: &[&str], shares: &[(&str, i64)]) -> ExpenseCheck {
        ExpenseCheck {
            amount_cents: amount,
            paid_by_member_id: payer.to_string(),
            member_ids: members.iter().map(|id| (*id).to_string()).collect(),
            shares: shares
                .iter()
                .map(|(id, cents)| ShareCheck {
                    member_id: (*id).to_string(),
                    share_cents: *cents,
                })
                .collect(),
        }
    }

    #[test]
    fn accepts_an_exact_split_when_the_payer_is_a_member() {
        let issues = validate_expense(&check(100, "a", &["a", "b"], &[("a", 40), ("b", 60)]));
        assert!(issues.is_empty());
    }

    #[test]
    fn rejects_a_non_positive_amount() {
        assert_eq!(
            validate_expense(&check(0, "a", &["a"], &[("a", 0)]))[0].code,
            "amount_not_positive"
        );
        assert_eq!(
            validate_expense(&check(-5, "a", &["a"], &[("a", -5)]))[0].code,
            "amount_not_positive"
        );
    }

    #[test]
    fn rejects_a_payer_who_is_not_on_the_trip() {
        let issues = validate_expense(&check(100, "z", &["a", "b"], &[("a", 100)]));
        assert_eq!(issues[0].field, "paidByMemberId");
        assert_eq!(issues[0].code, "payer_not_member");
    }

    #[test]
    fn rejects_shares_that_miss_the_amount_by_one_cent() {
        let issues = validate_expense(&check(100, "a", &["a", "b"], &[("a", 40), ("b", 59)]));
        assert_eq!(issues[0].field, "shares");
        assert_eq!(issues[0].code, "shares_not_exact");
        assert_eq!(issues[0].message, "Shares must add up to the amount exactly");
    }

    #[test]
    fn rejects_a_negative_duplicate_or_unknown_share() {
        assert_eq!(
            validate_expense(&check(100, "a", &["a"], &[("a", -1)]))[0].code,
            "share_negative"
        );
        assert_eq!(
            validate_expense(&check(100, "a", &["a"], &[("a", 40), ("a", 60)]))[0].code,
            "duplicate_share"
        );
        assert_eq!(
            validate_expense(&check(100, "a", &["a"], &[("b", 100)]))[0].code,
            "share_not_member"
        );
    }
}
