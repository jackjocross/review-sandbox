export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

const MAX_TITLE_LENGTH = 200;
const MAX_TAG_LENGTH = 32;

export function sanitizeTitle(title: string): string {
  const trimmed = title.replace(/\s+/g, " ").trim();
  if (trimmed.length === 0) {
    throw new ValidationError("Task title cannot be empty");
  }
  if (trimmed.length > MAX_TITLE_LENGTH) {
    throw new ValidationError(`Task title cannot be longer than ${MAX_TITLE_LENGTH} characters`);
  }
  return trimmed;
}

export function sanitizeTags(tags: string[] = []): string[] {
  const seen = new Set<string>();
  for (const raw of tags) {
    const tag = raw.trim().toLowerCase();
    if (tag.length === 0) continue;
    if (tag.length > MAX_TAG_LENGTH) {
      throw new ValidationError(`Tag "${tag}" is longer than ${MAX_TAG_LENGTH} characters`);
    }
    if (!/^[a-z0-9][a-z0-9_-]*$/.test(tag)) {
      throw new ValidationError(`Tag "${tag}" may only contain letters, digits, "-" and "_"`);
    }
    seen.add(tag);
  }
  return [...seen].sort();
}
