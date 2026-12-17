import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import {
  type NewTaskInput,
  type Priority,
  type Task,
  type TaskStatus,
  isTaskStatus,
  normalizeRemindBefore,
  normalizeTags,
  normalizeTitle,
} from "../models/task.js";
import { type Clock, isOverdue, parseDateOnly, parseDueDate, reminderTime, systemClock, toIso } from "../utils/dates.js";
import { generateId, resolveIdPrefix } from "../utils/id.js";
import { nextOccurrence } from "../utils/recurrence.js";
import { type SortKey, sortTasks } from "../utils/sort.js";

interface StoreFile {
  version: 1;
  tasks: Task[];
}

export interface ListFilter {
  status?: TaskStatus;
  tag?: string;
  priority?: Priority;
  includeDone?: boolean;
  /** Only tasks with a due date before today. */
  overdue?: boolean;
  sort?: SortKey;
}

export interface DueReminder {
  task: Task;
  remindAt: Date;
}

export class TaskNotFoundError extends Error {
  constructor(id: string) {
    super(`Task "${id}" not found`);
    this.name = "TaskNotFoundError";
  }
}

export class TaskStore {
  constructor(
    private readonly filePath: string,
    private readonly clock: Clock = systemClock,
  ) {}

  async list(filter: ListFilter = {}): Promise<Task[]> {
    const { tasks } = await this.load();
    const now = this.clock();
    const filtered = tasks
      .map(withDefaults)
      .filter((t) => (filter.status ? t.status === filter.status : true))
      .filter((t) => (filter.tag ? t.tags.includes(filter.tag.toLowerCase()) : true))
      .filter((t) => (filter.priority ? t.priority === filter.priority : true))
      .filter((t) => (filter.includeDone || filter.status ? true : t.status !== "done"))
      .filter((t) => (filter.overdue ? t.dueDate !== undefined && isOverdue(t.dueDate, now) : true));
    return sortTasks(filtered, filter.sort ?? "created");
  }

  async get(idOrPrefix: string): Promise<Task> {
    const { tasks } = await this.load();
    return this.find(tasks, idOrPrefix);
  }

  async add(input: NewTaskInput): Promise<Task> {
    const data = await this.load();
    const now = toIso(this.clock());
    const task: Task = {
      id: this.uniqueId(data.tasks),
      title: normalizeTitle(input.title),
      status: "open",
      tags: normalizeTags(input.tags),
      priority: input.priority ?? "normal",
      createdAt: now,
      updatedAt: now,
    };
    if (input.dueDate !== undefined) task.dueDate = parseDueDate(input.dueDate, this.clock());
    if (input.remindBeforeMinutes !== undefined) {
      if (task.dueDate === undefined) throw new Error("A reminder requires a due date");
      task.remindBeforeMinutes = normalizeRemindBefore(input.remindBeforeMinutes);
    }
    if (input.recurrence !== undefined) {
      if (task.dueDate === undefined) throw new Error("A recurring task requires a due date");
      task.recurrence = input.recurrence;
    }
    data.tasks.push(task);
    await this.save(data);
    return task;
  }

  async update(
    idOrPrefix: string,
    changes: Partial<Pick<Task, "title" | "tags" | "priority" | "dueDate" | "remindBeforeMinutes">>,
  ): Promise<Task> {
    const data = await this.load();
    const task = this.find(data.tasks, idOrPrefix);
    if (changes.title !== undefined) task.title = normalizeTitle(changes.title);
    if (changes.tags !== undefined) task.tags = normalizeTags(changes.tags);
    if (changes.priority !== undefined) task.priority = changes.priority;
    if (changes.dueDate !== undefined) task.dueDate = parseDueDate(changes.dueDate, this.clock());
    if (changes.remindBeforeMinutes !== undefined) {
      if (task.dueDate === undefined) throw new Error("A reminder requires a due date");
      task.remindBeforeMinutes = normalizeRemindBefore(changes.remindBeforeMinutes);
    }
    task.updatedAt = toIso(this.clock());
    await this.save(data);
    return task;
  }

  /**
   * Marks a task done. If the task is recurring, the next occurrence is created and
   * returned as well.
   */
  async complete(idOrPrefix: string): Promise<{ task: Task; next?: Task }> {
    const data = await this.load();
    const task = this.find(data.tasks, idOrPrefix);
    const now = toIso(this.clock());
    task.status = "done";
    task.updatedAt = now;
    task.completedAt = now;

    let next: Task | undefined;
    if (task.recurrence !== undefined && task.dueDate !== undefined) {
      next = {
        ...task,
        id: this.uniqueId(data.tasks),
        status: "open",
        dueDate: nextOccurrence(task.dueDate, task.recurrence),
        recurrenceParentId: task.recurrenceParentId ?? task.id,
        createdAt: now,
        updatedAt: now,
      };
      delete next.completedAt;
      data.tasks.push(next);
    }

    await this.save(data);
    return { task, next };
  }

  async setStatus(idOrPrefix: string, status: TaskStatus): Promise<Task> {
    if (!isTaskStatus(status)) throw new Error(`Unknown status "${status}"`);
    const data = await this.load();
    const task = this.find(data.tasks, idOrPrefix);
    const now = toIso(this.clock());
    task.status = status;
    task.updatedAt = now;
    if (status === "done") {
      task.completedAt = now;
    } else {
      delete task.completedAt;
    }
    await this.save(data);
    return task;
  }

  async remove(idOrPrefix: string): Promise<Task> {
    const data = await this.load();
    const task = this.find(data.tasks, idOrPrefix);
    data.tasks = data.tasks.filter((t) => t.id !== task.id);
    await this.save(data);
    return task;
  }

  /** Reminders for open tasks whose reminder time has passed and whose task is not done. */
  async dueReminders(): Promise<DueReminder[]> {
    const { tasks } = await this.load();
    const now = this.clock();
    const reminders: DueReminder[] = [];
    for (const task of tasks.map(withDefaults)) {
      if (task.status === "done" || task.dueDate === undefined || task.remindBeforeMinutes === undefined) continue;
      const remindAt = reminderTime(task.dueDate, task.remindBeforeMinutes);
      if (remindAt.getTime() <= now.getTime()) reminders.push({ task, remindAt });
    }
    return reminders.sort((a, b) => a.remindAt.getTime() - b.remindAt.getTime());
  }

  private find(tasks: Task[], idOrPrefix: string): Task {
    let id: string;
    try {
      id = resolveIdPrefix(tasks.map((t) => t.id), idOrPrefix);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith("No task matches")) {
        throw new TaskNotFoundError(idOrPrefix);
      }
      throw err;
    }
    const task = tasks.find((t) => t.id === id);
    if (!task) throw new TaskNotFoundError(idOrPrefix);
    return withDefaults(task);
  }

  private uniqueId(tasks: Task[]): string {
    const existing = new Set(tasks.map((t) => t.id));
    let id = generateId();
    while (existing.has(id)) id = generateId();
    return id;
  }

  private async load(): Promise<StoreFile> {
    let raw: string;
    try {
      raw = await readFile(this.filePath, "utf8");
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") {
        return { version: 1, tasks: [] };
      }
      throw err;
    }
    const parsed = JSON.parse(raw) as StoreFile;
    if (parsed.version !== 1 || !Array.isArray(parsed.tasks)) {
      throw new Error(`Unsupported task file format in ${this.filePath}`);
    }
    return parsed;
  }

  private async save(data: StoreFile): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify(data, null, 2) + "\n", "utf8");
    await rename(tmp, this.filePath);
  }
}

/** Tasks written before priorities existed are treated as "normal". */
function withDefaults(task: Task): Task {
  if (task.priority !== undefined) return task;
  return { ...task, priority: "normal" };
}

export function isValidStoredDate(value: string): boolean {
  try {
    parseDateOnly(value);
    return true;
  } catch {
    return false;
  }
}
