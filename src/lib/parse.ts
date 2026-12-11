import type { ZodType } from "zod";
import type { ValidationIssue } from "../domain";
import { err, ok, type Result } from "./result";

export function parseWith<T>(
  schema: ZodType<T>,
  input: unknown,
): Result<T, ValidationIssue[]> {
  const parsed = schema.safeParse(input);
  if (parsed.success) return ok(parsed.data);
  return err(
    parsed.error.issues.map((issue) => ({
      field: issue.path.join(".") || "form",
      code: issue.code,
      message: issue.message,
    })),
  );
}
