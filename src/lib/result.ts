/** A value or a failure. Callers branch on `ok` instead of throwing across layers. */
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

export async function fromPromise<T>(
  promise: Promise<T>,
  message: string,
): Promise<Result<T, string>> {
  try {
    return ok(await promise);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown error";
    return err(`${message} ${detail}`);
  }
}
