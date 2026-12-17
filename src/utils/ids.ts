import { randomBytes } from "node:crypto";

const ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz";

/** Generates a short, lowercase, URL-safe id. */
export function generateId(length = 8): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += ALPHABET[bytes[i]! % ALPHABET.length];
  }
  return out;
}

/** Finds the single id that starts with the given prefix (idOrPrefix), or throws if none or several match. */
export function matchIdPrefix(ids: string[], prefix: string): string {
  if (prefix.length === 0) {
    throw new Error("Id prefix cannot be empty");
  }
  if (ids.includes(prefix)) return prefix;
  const matches = ids.filter((id) => id.startsWith(prefix));
  if (matches.length === 0) {
    throw new Error(`No task matches id "${prefix}"`);
  }
  if (matches.length > 1) {
    throw new Error(`Id "${prefix}" is ambiguous (${matches.length} matches)`);
  }
  return matches[0]!;
}
