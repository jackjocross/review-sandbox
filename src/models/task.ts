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

export function isTaskStatus(value: unknown): value is TaskStatus {
  return typeof value === "string" && (TASK_STATUSES as readonly string[]).includes(value);
}
