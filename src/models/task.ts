export type TaskStatus = "open" | "in_progress" | "done";

export const TASK_STATUSES: readonly TaskStatus[] = ["open", "in_progress", "done"];

export type Priority = "low" | "normal" | "high" | "urgent";

export const PRIORITIES: readonly Priority[] = ["low", "normal", "high", "urgent"];

export type Recurrence = "daily" | "weekly" | "monthly";

export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  tags: string[];
  priority: Priority;
  /** Due date as YYYY-MM-DD (local calendar date). */
  dueDate?: string;
  /** How many minutes before the due date a reminder should fire. */
  remindBeforeMinutes?: number;
  /** Repeat rule. Requires a due date; completing the task schedules the next occurrence. */
  recurrence?: Recurrence;
  /** Id of the recurring task this occurrence was spawned from. */
  recurrenceParentId?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface NewTaskInput {
  title: string;
  tags?: string[];
  priority?: Priority;
  dueDate?: string;
  remindBeforeMinutes?: number;
  recurrence?: Recurrence;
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

export function isPriority(value: unknown): value is Priority {
  return typeof value === "string" && (PRIORITIES as readonly string[]).includes(value);
}

export function parsePriority(value: string): Priority {
  const normalized = value.trim().toLowerCase();
  const aliases: Record<string, Priority> = { p0: "urgent", p1: "high", p2: "normal", p3: "low" };
  const priority = aliases[normalized] ?? normalized;
  if (!isPriority(priority)) {
    throw new ValidationError(`Unknown priority "${value}". Use one of: ${PRIORITIES.join(", ")}`);
  }
  return priority;
}

export function normalizeRemindBefore(minutes: number): number {
  if (!Number.isInteger(minutes) || minutes < 0) {
    throw new ValidationError("Reminder offset must be a non-negative whole number of minutes");
  }
  if (minutes > 60 * 24 * 30) {
    throw new ValidationError("Reminder offset cannot be more than 30 days");
  }
  return minutes;
}
