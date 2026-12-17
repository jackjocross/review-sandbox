import type { Task } from "../models/task.js";
import { formatRelative } from "../utils/dates.js";

const MARKERS: Record<Task["status"], string> = {
  open: "[ ]",
  in_progress: "[~]",
  done: "[x]",
};

export function formatTaskLine(task: Task, now: Date = new Date()): string {
  const tags = task.tags.length > 0 ? `  #${task.tags.join(" #")}` : "";
  return `${MARKERS[task.status]} ${task.id}  ${task.title}${tags}  (${formatRelative(task.createdAt, now)})`;
}

export function formatTaskList(tasks: Task[], now: Date = new Date()): string {
  if (tasks.length === 0) return "No tasks.";
  return tasks.map((t) => formatTaskLine(t, now)).join("\n");
}

export function formatJson(value: unknown): string {
  return JSON.stringify(value, null, 2);
}
