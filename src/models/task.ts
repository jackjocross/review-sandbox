export type TaskStatus = "open" | "in_progress" | "done";

export const TASK_STATUSES: readonly TaskStatus[] = ["open", "in_progress", "done"];

export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface NewTaskInput {
  title: string;
  tags?: string[];
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

const MAX_TITLE_LENGTH = 200;
const MAX_TAG_LENGTH = 32;

export function normalizeTitle(title: string): string {
  const trimmed = title.replace(/\s+/g, " ").trim();
  if (trimmed.length === 0) {
    throw new ValidationError("Task title cannot be empty");
  }
  if (trimmed.length > MAX_TITLE_LENGTH) {
    throw new ValidationError(`Task title cannot be longer than ${MAX_TITLE_LENGTH} characters`);
  }
  return trimmed;
}

export function normalizeTags(tags: string[] = []): string[] {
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

export function isTaskStatus(value: unknown): value is TaskStatus {
  return typeof value === "string" && (TASK_STATUSES as readonly string[]).includes(value);
}
