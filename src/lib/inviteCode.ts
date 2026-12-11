/** Dropped 0/O and 1/I so a code read aloud is not ambiguous. */
export const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function createInviteCode(pick: (alphabetLength: number) => number = randomIndex): string {
  let code = "";
  for (let i = 0; i < 6; i += 1) {
    code += INVITE_ALPHABET[pick(INVITE_ALPHABET.length)];
  }
  return code;
}

export function unusedInviteCode(
  taken: ReadonlySet<string>,
  pick?: (alphabetLength: number) => number,
): string {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = createInviteCode(pick);
    if (!taken.has(code)) return code;
  }
  throw new Error("Could not make an invite code");
}

function randomIndex(max: number): number {
  const limit = 256 - (256 % max);
  const bytes = new Uint8Array(1);
  for (;;) {
    crypto.getRandomValues(bytes);
    if (bytes[0] < limit) return bytes[0] % max;
  }
}
