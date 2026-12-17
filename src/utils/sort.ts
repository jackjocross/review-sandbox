import { type Priority, type Task } from "../models/task.js";

export type SortKey = "created" | "due" | "priority";

export const SORT_KEYS: readonly SortKey[] = ["created", "due", "priority"];

const PRIORITY_RANK: Record<Priority, number> = {
  urgent: 0,
  high: 1,
  normal: 2,
  low: 3,
};

export function isSortKey(value: unknown): value is SortKey {
  return typeof value === "string" && (SORT_KEYS as readonly string[]).includes(value);
}

function byCreated(a: Task, b: Task): number {
  return a.createdAt.localeCompare(b.createdAt);
}

/** Tasks without a due date sort after tasks that have one. */
function byDue(a: Task, b: Task): number {
  if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate) || byCreated(a, b);
  if (a.dueDate) return -1;
  if (b.dueDate) return 1;
  return byCreated(a, b);
}

function byPriority(a: Task, b: Task): number {
  const diff = PRIORITY_RANK[a.priority ?? "normal"] - PRIORITY_RANK[b.priority ?? "normal"];
  return diff || byDue(a, b);
}

export function sortTasks(tasks: Task[], key: SortKey = "created"): Task[] {
  const copy = [...tasks];
  switch (key) {
    case "due":
      return copy.sort(byDue);
    case "priority":
      return copy.sort(byPriority);
    case "created":
    default:
      return copy.sort(byCreated);
  }
}
