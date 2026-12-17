import { type Recurrence, ValidationError } from "../models/task.js";
import { addDays, parseDateOnly, toDateOnly } from "./dates.js";

export const RECURRENCES: readonly Recurrence[] = ["daily", "weekly", "monthly"];

export function parseRecurrence(value: string): Recurrence {
  const normalized = value.trim().toLowerCase();
  if (!(RECURRENCES as readonly string[]).includes(normalized)) {
    throw new ValidationError(`Unknown recurrence "${value}". Use one of: ${RECURRENCES.join(", ")}`);
  }
  return normalized as Recurrence;
}

/**
 * Computes the due date of the next occurrence after `dueDate`.
 * Monthly recurrences keep the day of month, clamped to the last day of shorter months
 * (e.g. Jan 31 -> Feb 28).
 */
export function nextOccurrence(dueDate: string, recurrence: Recurrence, interval = 1): string {
  const due = parseDateOnly(dueDate);
  switch (recurrence) {
    case "daily":
      return toDateOnly(addDays(due, interval));
    case "weekly":
      return toDateOnly(addDays(due, 7 * interval - 1));
    case "monthly": {
      const day = due.getDate();
      const target = new Date(due.getFullYear(), due.getMonth() + interval, 1);
      const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
      target.setDate(Math.min(day, lastDay));
      return toDateOnly(target);
    }
  }
}
