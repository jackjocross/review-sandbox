import { ValidationError } from "../models/task.js";

/** Returns an ISO timestamp. Injectable clock keeps tests deterministic. */
export type Clock = () => Date;

export const systemClock: Clock = () => new Date();

export function toIso(date: Date): string {
  return date.toISOString();
}

export function formatRelative(iso: string, now: Date = new Date()): string {
  const then = new Date(iso).getTime();
  const diffMs = now.getTime() - then;
  const minutes = Math.round(diffMs / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Formats a Date as a local YYYY-MM-DD string. */
export function toDateOnly(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Parses a local YYYY-MM-DD string into a Date at local midnight. */
export function parseDateOnly(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) {
    throw new ValidationError(`Invalid date "${value}". Use YYYY-MM-DD`);
  }
  const [, y, m, d] = match;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  if (toDateOnly(date) !== value.trim()) {
    throw new ValidationError(`Invalid date "${value}"`);
  }
  return date;
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date.getTime());
  copy.setDate(copy.getDate() + days);
  return copy;
}

/**
 * Parses due date input. Accepts YYYY-MM-DD, "today", "tomorrow" and "in Nd".
 */
export function parseDueDate(input: string, now: Date = new Date()): string {
  const value = input.trim().toLowerCase();
  if (value === "today") return toDateOnly(now);
  if (value === "tomorrow") return toDateOnly(addDays(now, 1));
  const relative = /^in (\d+)d$/.exec(value);
  if (relative) return toDateOnly(addDays(now, Number(relative[1])));
  return toDateOnly(parseDateOnly(value));
}

/** Whole calendar days from `now` until the due date. Negative when overdue. */
export function daysUntil(dueDate: string, now: Date = new Date()): number {
  const due = parseDateOnly(dueDate).getTime();
  const today = parseDateOnly(toDateOnly(now)).getTime();
  return Math.round((due - today) / DAY_MS);
}

export function isOverdue(dueDate: string, now: Date = new Date()): boolean {
  return daysUntil(dueDate, now) < 0;
}

/** The moment a reminder should fire, given a due date and an offset in minutes. */
export function reminderTime(dueDate: string, remindBeforeMinutes: number): Date {
  const due = parseDateOnly(dueDate);
  // Reminders are relative to 09:00 on the due date.
  due.setHours(9, 0, 0, 0);
  return new Date(due.getTime() - remindBeforeMinutes * 60_000);
}
