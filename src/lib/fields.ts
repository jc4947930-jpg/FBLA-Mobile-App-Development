import { z } from "zod";

/** Free-text cap so one paste cannot fill the on-phone database. */
const TEXT_MAX = 500;

function isRealDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export const nameSchema = z
  .string()
  .trim()
  .min(1, "Enter a name")
  .max(60, "Use 60 characters or fewer");

export const textSchema = z
  .string()
  .trim()
  .min(1, "Enter some text")
  .max(TEXT_MAX, "Use 500 characters or fewer");

export const notesSchema = z.string().max(TEXT_MAX, "Use 500 characters or fewer");

export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .refine(isRealDate, "Enter a real date");

export const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm");

export const inviteCodeSchema = z
  .string()
  .trim()
  .regex(/^[A-Z0-9]{6}$/, "Use 6 letters or digits");

export const currencySchema = z
  .string()
  .trim()
  .regex(/^[A-Z]{3}$/, "Use a 3-letter currency code");

export const moneyTextSchema = z
  .string()
  .trim()
  .regex(/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/, "Enter an amount with at most 2 decimals")
  .refine((value) => value !== "0" && value !== "0.0" && value !== "0.00", {
    message: "Enter an amount greater than zero",
  });

export const centsSchema = z
  .number()
  .int("Amount must be whole cents")
  .positive("Enter an amount greater than zero")
  .max(Number.MAX_SAFE_INTEGER);
