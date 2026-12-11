import { err, ok, type Result } from "./result";

/**
 * Money is integer cents. Binary floats cannot represent every tenth of a cent,
 * so parsing goes through the decimal text, never `parseFloat`.
 */
const MONEY_TEXT = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/;

export function parseCents(input: string): Result<number, string> {
  const match = MONEY_TEXT.exec(input.trim());
  if (!match) {
    return err("Enter a positive amount with at most 2 decimals");
  }
  const whole = Number(match[1]);
  const fraction = Number((match[2] ?? "").padEnd(2, "0"));
  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(fraction)) {
    return err("Amount is too large");
  }
  const cents = whole * 100 + fraction;
  if (!Number.isSafeInteger(cents) || cents <= 0) {
    return err("Enter an amount greater than zero");
  }
  return ok(cents);
}

export function formatCents(cents: number, currency = "USD"): Result<string, string> {
  if (!Number.isSafeInteger(cents)) {
    return err("Amount must be integer cents");
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    return err("Currency must be a 3-letter code");
  }
  const negative = cents < 0;
  const absolute = Math.abs(cents);
  const whole = Math.trunc(absolute / 100);
  const fraction = String(absolute % 100).padStart(2, "0");
  return ok(`${currency} ${negative ? "-" : ""}${whole}.${fraction}`);
}

export function addCents(left: number, right: number): Result<number, string> {
  if (!Number.isSafeInteger(left) || !Number.isSafeInteger(right)) {
    return err("Amounts must be integer cents");
  }
  const sum = left + right;
  if (!Number.isSafeInteger(sum)) {
    return err("Amount is too large");
  }
  return ok(sum);
}

export function requireCents(value: number, field: string): number {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${field} must be integer cents`);
  }
  return value;
}

export function positiveCents(value: number, field: string): number {
  const cents = requireCents(value, field);
  if (cents <= 0) throw new Error(`${field} must be greater than zero`);
  return cents;
}

export function optionalCents(value: number | null, field: string): number | null {
  if (value === null) return null;
  const cents = requireCents(value, field);
  if (cents < 0) throw new Error(`${field} must be zero or more`);
  return cents;
}
