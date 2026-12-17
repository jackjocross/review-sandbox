import type { Task } from "../models/task.js";
import { daysUntil, formatRelative } from "../utils/dates.js";

const MARKERS: Record<Task["status"], string> = {
  open: "[ ]",
  in_progress: "[~]",
  done: "[x]",
};

const PRIORITY_LABELS: Partial<Record<Task["priority"], string>> = {
  urgent: "!!",
  high: "!",
  low: ".",
};

export function formatDue(dueDate: string, now: Date = new Date()): string {
  const days = daysUntil(dueDate, now);
  if (days < 0) return `due ${dueDate} (${-days}d overdue)`;
  if (days === 0) return `due ${dueDate} (today)`;
  if (days === 1) return `due ${dueDate} (tomorrow)`;
  return `due ${dueDate} (in ${days}d)`;
}

export function formatTaskLine(task: Task, now: Date = new Date()): string {
  const tags = task.tags.length > 0 ? `  #${task.tags.join(" #")}` : "";
  const priority = PRIORITY_LABELS[task.priority];
  const priorityText = priority ? ` ${priority}` : "";
  const due = task.dueDate && task.status !== "done" ? `  ${formatDue(task.dueDate, now)}` : "";
  const repeat = task.recurrence ? `  ↻ ${task.recurrence}` : "";
  return `${MARKERS[task.status]} ${task.id}  ${task.title}${priorityText}${tags}${due}${repeat}  (${formatRelative(task.createdAt, now)})`;
}

export function formatTaskList(tasks: Task[], now: Date = new Date()): string {
  if (tasks.length === 0) return "No tasks.";
  return tasks.map((t) => formatTaskLine(t, now)).join("\n");
}

export function formatJson(value: unknown): string {
  return JSON.stringify(value, null, 2);
}
