use crate::domain::expense::{ExpenseCheck, validate_expense as check_expense};
use crate::domain::settle::{
    LedgerExpense, LedgerSettlement, LedgerShare, Transfer, allocate_shares as split, settle_up as settle,
};
use crate::domain::validate::ValidationIssue;
use serde::Serialize;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AllocatedShare {
    pub member_id: String,
    pub share_cents: i64,
}

#[tauri::command]
pub fn validate_expense(check: ExpenseCheck) -> Vec<ValidationIssue> {
    check_expense(&check)
}

#[tauri::command]
pub fn allocate_shares(
    amount_cents: i64,
    member_ids: Vec<String>,
    weights: Vec<i64>,
    payer_id: String,
) -> Vec<AllocatedShare> {
    split(amount_cents, &member_ids, &weights, &payer_id)
        .into_iter()
        .map(|(member_id, share_cents)| AllocatedShare {
            member_id,
            share_cents,
        })
        .collect()
}

#[tauri::command]
pub fn settle_up(
    expenses: Vec<LedgerExpense>,
    shares: Vec<LedgerShare>,
    settlements: Vec<LedgerSettlement>,
) -> Vec<Transfer> {
    settle(&expenses, &shares, &settlements)
}
