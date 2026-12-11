const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** UUID v4 text, the id type stored in every SQLite primary key. */
export function createId(): string {
  const id = crypto.randomUUID();
  if (!UUID_V4.test(id)) {
    throw new Error("crypto.randomUUID did not return a UUID v4");
  }
  return id;
}
