use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LedgerExpense {
    pub id: String,
    pub amount_cents: i64,
    pub paid_by_member_id: String,
}

#[derive(Debug, Clone, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LedgerShare {
    pub expense_id: String,
    pub member_id: String,
    pub share_cents: i64,
}

#[derive(Debug, Clone, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LedgerSettlement {
    pub from_member_id: String,
    pub to_member_id: String,
    pub amount_cents: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Transfer {
    pub from_member_id: String,
    pub to_member_id: String,
    pub amount_cents: i64,
}

/// Equal or percent splits use integer division. Every leftover cent goes to the payer
/// so the shares add up to the amount exactly. If the payer is not in the split, the
/// first person gets those cents — the caller should include the payer.
pub fn allocate_shares(amount_cents: i64, member_ids: &[String], weights: &[i64], payer_id: &str) -> Vec<(String, i64)> {
    if amount_cents <= 0 || member_ids.is_empty() || member_ids.len() != weights.len() {
        return Vec::new();
    }
    if weights.iter().any(|weight| *weight < 0) {
        return Vec::new();
    }
    let Some(total_weight) = weights.iter().try_fold(0i64, |sum, weight| sum.checked_add(*weight)) else {
        return Vec::new();
    };
    if total_weight <= 0 {
        return Vec::new();
    }
    let mut shares = Vec::with_capacity(member_ids.len());
    for weight in weights {
        let Some(product) = amount_cents.checked_mul(*weight) else {
            return Vec::new();
        };
        shares.push(product / total_weight);
    }
    let assigned: i64 = shares.iter().sum();
    let leftover = amount_cents - assigned;
    let payer_index = member_ids.iter().position(|id| id == payer_id).unwrap_or(0);
    if let Some(slot) = shares.get_mut(payer_index) {
        *slot += leftover;
    }
    member_ids.iter().cloned().zip(shares).collect()
}

/// Positive balance: the group owes this person. Negative: this person owes the group.
fn member_balances(
    expenses: &[LedgerExpense],
    shares: &[LedgerShare],
    settlements: &[LedgerSettlement],
) -> BTreeMap<String, i64> {
    let mut balances = BTreeMap::new();
    let known: BTreeMap<&str, &LedgerExpense> = expenses.iter().map(|expense| (expense.id.as_str(), expense)).collect();
    for expense in expenses {
        *balances.entry(expense.paid_by_member_id.clone()).or_insert(0) += expense.amount_cents;
    }
    for share in shares {
        if !known.contains_key(share.expense_id.as_str()) {
            continue;
        }
        *balances.entry(share.member_id.clone()).or_insert(0) -= share.share_cents;
    }
    for settlement in settlements {
        if settlement.amount_cents <= 0 {
            continue;
        }
        *balances.entry(settlement.from_member_id.clone()).or_insert(0) += settlement.amount_cents;
        *balances.entry(settlement.to_member_id.clone()).or_insert(0) -= settlement.amount_cents;
    }
    balances
}

/// Match the largest creditor with the largest debtor. Ties use the smaller member id
/// so the same rows always produce the same payments. Each payment clears at least one
/// person, so the list is at most N−1 long.
pub fn settle_up(
    expenses: &[LedgerExpense],
    shares: &[LedgerShare],
    settlements: &[LedgerSettlement],
) -> Vec<Transfer> {
    let mut balances = member_balances(expenses, shares, settlements);
    let mut transfers = Vec::new();
    loop {
        let creditor = balances
            .iter()
            .filter(|(_, balance)| **balance > 0)
            .max_by(|left, right| left.1.cmp(right.1).then_with(|| right.0.cmp(left.0)))
            .map(|(id, balance)| (id.clone(), *balance));
        let debtor = balances
            .iter()
            .filter(|(_, balance)| **balance < 0)
            .min_by(|left, right| left.1.cmp(right.1).then_with(|| left.0.cmp(right.0)))
            .map(|(id, balance)| (id.clone(), *balance));
        let (Some((creditor_id, credit)), Some((debtor_id, debt))) = (creditor, debtor) else {
            break;
        };
        if creditor_id == debtor_id {
            break;
        }
        let amount = credit.min(-debt);
        if amount <= 0 {
            break;
        }
        if let Some(slot) = balances.get_mut(&debtor_id) {
            *slot += amount;
        }
        if let Some(slot) = balances.get_mut(&creditor_id) {
            *slot -= amount;
        }
        transfers.push(Transfer {
            from_member_id: debtor_id,
            to_member_id: creditor_id,
            amount_cents: amount,
        });
    }
    transfers
}

#[cfg(test)]
mod tests {
    use super::{
        LedgerExpense, LedgerSettlement, LedgerShare, Transfer, allocate_shares, member_balances, settle_up,
    };

    fn ids(names: &[&str]) -> Vec<String> {
        names.iter().map(|name| (*name).to_string()).collect()
    }

    fn expense(id: &str, amount: i64, payer: &str) -> LedgerExpense {
        LedgerExpense {
            id: id.to_string(),
            amount_cents: amount,
            paid_by_member_id: payer.to_string(),
        }
    }

    fn share(expense_id: &str, member: &str, cents: i64) -> LedgerShare {
        LedgerShare {
            expense_id: expense_id.to_string(),
            member_id: member.to_string(),
            share_cents: cents,
        }
    }

    fn paid(from: &str, to: &str, cents: i64) -> LedgerSettlement {
        LedgerSettlement {
            from_member_id: from.to_string(),
            to_member_id: to.to_string(),
            amount_cents: cents,
        }
    }

    fn transfer(from: &str, to: &str, cents: i64) -> Transfer {
        Transfer {
            from_member_id: from.to_string(),
            to_member_id: to.to_string(),
            amount_cents: cents,
        }
    }

    fn sum_balances(expenses: &[LedgerExpense], shares: &[LedgerShare], settlements: &[LedgerSettlement]) -> i64 {
        member_balances(expenses, shares, settlements).values().sum()
    }

    #[test]
    fn leftover_cents_go_to_the_payer() {
        let members = ids(&["a", "b", "c"]);
        let shares = allocate_shares(100, &members, &[1, 1, 1], "a");
        assert_eq!(shares, vec![("a".into(), 34), ("b".into(), 33), ("c".into(), 33)]);
        let payer_b = allocate_shares(100, &members, &[1, 1, 1], "b");
        assert_eq!(payer_b[1].1, 34);
        assert_eq!(payer_b.iter().map(|(_, cents)| cents).sum::<i64>(), 100);
        let six = ids(&["a", "b", "c", "d", "e", "f"]);
        let wide = allocate_shares(1000, &six, &[1, 1, 1, 1, 1, 1], "a");
        assert_eq!(wide[0].1, 170);
        assert!(wide[1..].iter().all(|(_, cents)| *cents == 166));
        assert_eq!(wide.iter().map(|(_, cents)| cents).sum::<i64>(), 1000);
    }

    #[test]
    fn zero_balances_produce_no_transfers() {
        let expenses = vec![expense("e1", 50, "a"), expense("e2", 50, "b")];
        let shares = vec![share("e1", "a", 50), share("e2", "b", 50)];
        assert!(settle_up(&expenses, &shares, &[]).is_empty());
        assert_eq!(sum_balances(&expenses, &shares, &[]), 0);

        let shared = vec![expense("e1", 100, "a")];
        let split = vec![share("e1", "a", 50), share("e1", "b", 50)];
        let settled = vec![paid("b", "a", 50)];
        assert!(settle_up(&shared, &split, &settled).is_empty());
        assert_eq!(sum_balances(&shared, &split, &settled), 0);
    }

    #[test]
    fn uneven_cents_settle_without_a_leftover() {
        let expenses = vec![expense("e1", 100, "a")];
        let shares = vec![share("e1", "a", 34), share("e1", "b", 33), share("e1", "c", 33)];
        assert_eq!(sum_balances(&expenses, &shares, &[]), 0);
        assert_eq!(
            settle_up(&expenses, &shares, &[]),
            vec![transfer("b", "a", 33), transfer("c", "a", 33)]
        );
    }

    #[test]
    fn two_people() {
        let expenses = vec![expense("e1", 100, "a")];
        let shares = vec![share("e1", "a", 40), share("e1", "b", 60)];
        assert_eq!(settle_up(&expenses, &shares, &[]), vec![transfer("b", "a", 60)]);
    }

    #[test]
    fn three_people() {
        let expenses = vec![expense("e1", 300, "a")];
        let shares = vec![share("e1", "a", 100), share("e1", "b", 100), share("e1", "c", 100)];
        let transfers = settle_up(&expenses, &shares, &[]);
        assert_eq!(transfers.len(), 2);
        assert_eq!(transfers, vec![transfer("b", "a", 100), transfer("c", "a", 100)]);
    }

    #[test]
    fn five_people() {
        let members = ids(&["a", "b", "c", "d", "e"]);
        let split = allocate_shares(500, &members, &[1, 1, 1, 1, 1], "a");
        let expenses = vec![expense("e1", 500, "a")];
        let shares: Vec<LedgerShare> = split
            .into_iter()
            .map(|(member, cents)| share("e1", &member, cents))
            .collect();
        let transfers = settle_up(&expenses, &shares, &[]);
        assert_eq!(transfers.len(), 4);
        assert!(transfers.iter().all(|row| row.amount_cents == 100 && row.to_member_id == "a"));
    }

    #[test]
    fn already_settled_amounts_reduce_what_is_left() {
        let expenses = vec![expense("e1", 100, "a")];
        let shares = vec![share("e1", "a", 40), share("e1", "b", 60)];
        assert_eq!(
            settle_up(&expenses, &shares, &[paid("b", "a", 20)]),
            vec![transfer("b", "a", 40)]
        );
        assert!(settle_up(&expenses, &shares, &[paid("b", "a", 60)]).is_empty());
    }

    #[test]
    fn editing_an_expense_changes_the_transfers() {
        let expenses = vec![expense("e1", 100, "a"), expense("e2", 50, "b")];
        let shares = vec![
            share("e1", "a", 50),
            share("e1", "b", 50),
            share("e2", "a", 25),
            share("e2", "b", 25),
        ];
        let before = settle_up(&expenses, &shares, &[]);
        let after_edit = settle_up(
            &expenses[..1],
            &[share("e1", "a", 100), share("e1", "b", 0)],
            &[],
        );
        let after_delete = settle_up(&expenses[..1], &shares[..2], &[]);
        assert_eq!(before, vec![transfer("b", "a", 25)]);
        assert!(after_edit.is_empty());
        assert_eq!(after_delete, vec![transfer("b", "a", 50)]);
    }

    #[test]
    fn balances_sum_to_zero_and_transfers_never_exceed_n_minus_one() {
        for people in 2..=6 {
            for seed in 0..20 {
                let (expenses, shares) = generated(people, seed);
                let balances = member_balances(&expenses, &shares, &[]);
                assert_eq!(balances.values().sum::<i64>(), 0, "seed {seed} people {people}");
                let transfers = settle_up(&expenses, &shares, &[]);
                assert!(
                    transfers.len() < people,
                    "{} transfers for {people}",
                    transfers.len()
                );
                let mut left = balances;
                for row in &transfers {
                    *left.get_mut(&row.from_member_id).expect("debtor") += row.amount_cents;
                    *left.get_mut(&row.to_member_id).expect("creditor") -= row.amount_cents;
                    assert!(row.amount_cents > 0);
                    assert_ne!(row.from_member_id, row.to_member_id);
                }
                assert!(left.values().all(|cents| *cents == 0));
                assert_eq!(settle_up(&expenses, &shares, &[]), transfers);
            }
        }
    }

    fn generated(people: usize, seed: u32) -> (Vec<LedgerExpense>, Vec<LedgerShare>) {
        let member_ids = (0..people).map(|index| format!("m{index}")).collect::<Vec<_>>();
        let weights = vec![1i64; people];
        let mut state = u64::from(seed) + 1;
        let mut expenses = Vec::new();
        let mut shares = Vec::new();
        for index in 0..4 {
            state = state.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            let amount = (state % 4000) as i64 + people as i64;
            let payer = member_ids[(state as usize) % people].clone();
            let id = format!("e{index}");
            for (member_id, share_cents) in allocate_shares(amount, &member_ids, &weights, &payer) {
                shares.push(share(&id, &member_id, share_cents));
            }
            expenses.push(expense(&id, amount, &payer));
        }
        (expenses, shares)
    }
}
