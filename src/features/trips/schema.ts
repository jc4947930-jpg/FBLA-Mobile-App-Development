import { z } from "zod";
import type { TripDraft, ValidationIssue } from "../../domain";
import { currencySchema, dateSchema, inviteCodeSchema, nameSchema } from "../../lib/fields";
import { parseWith } from "../../lib/parse";
import type { Result } from "../../lib/result";

const coverEmojiSchema = z.string().trim().min(1, "Choose an emoji").max(8, "Use a shorter emoji");

export const tripFormSchema = z.object({
  name: nameSchema,
  destination: nameSchema,
  startDate: dateSchema,
  endDate: dateSchema,
  currency: currencySchema,
  status: z.enum(["planning", "active", "completed"]),
  inviteCode: inviteCodeSchema,
  coverEmoji: coverEmojiSchema,
});

export const createTripSchema = z.object({
  name: nameSchema,
  destination: z.string().trim().min(1, "Enter a destination").max(60, "Use 60 characters or fewer"),
  startDate: dateSchema,
  endDate: dateSchema,
  currency: currencySchema,
  coverEmoji: coverEmojiSchema,
  displayName: nameSchema,
});

export const joinFormSchema = z.object({
  inviteCode: inviteCodeSchema,
  displayName: nameSchema,
});

export function parseTripForm(input: unknown): Result<TripDraft, ValidationIssue[]> {
  return parseWith(tripFormSchema, input);
}

export function parseCreateTrip(input: unknown): Result<z.infer<typeof createTripSchema>, ValidationIssue[]> {
  return parseWith(createTripSchema, input);
}

export function parseJoinForm(input: unknown): Result<z.infer<typeof joinFormSchema>, ValidationIssue[]> {
  return parseWith(joinFormSchema, input);
}

export function parseMemberName(input: unknown): Result<string, ValidationIssue[]> {
  return parseWith(nameSchema, input);
}
