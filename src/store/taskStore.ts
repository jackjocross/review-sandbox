import {
  type NewTaskInput,
  type Task,
  type TaskStatus,
  isTaskStatus,
} from "../models/task.js";
import { sanitizeTags, sanitizeTitle } from "../models/validation.js";
import { type Clock, systemClock, toIso } from "../utils/dates.js";
import { generateId, matchIdPrefix } from "../utils/ids.js";
import { type StoreFile, loadTaskFile, writeTaskFile } from "./jsonFile.js";

export interface ListFilter {
  status?: TaskStatus;
  tag?: string;
  includeDone?: boolean;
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
    return tasks
      .filter((t) => (filter.status ? t.status === filter.status : true))
      .filter((t) => (filter.tag ? t.tags.includes(filter.tag.toLowerCase()) : true))
      .filter((t) => (filter.includeDone || filter.status ? true : t.status !== "done"))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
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
      title: sanitizeTitle(input.title),
      status: "open",
      tags: sanitizeTags(input.tags),
      createdAt: now,
      updatedAt: now,
    };
    data.tasks.push(task);
    await this.save(data);
    return task;
  }

  async update(idOrPrefix: string, changes: Partial<Pick<Task, "title" | "tags">>): Promise<Task> {
    const data = await this.load();
    const task = this.find(data.tasks, idOrPrefix);
    if (changes.title !== undefined) task.title = sanitizeTitle(changes.title);
    if (changes.tags !== undefined) task.tags = sanitizeTags(changes.tags);
    task.updatedAt = toIso(this.clock());
    await this.save(data);
    return task;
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

  private find(tasks: Task[], idOrPrefix: string): Task {
    let id: string;
    try {
      id = matchIdPrefix(tasks.map((t) => t.id), idOrPrefix);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith("No task matches")) {
        throw new TaskNotFoundError(idOrPrefix);
      }
      throw err;
    }
    const task = tasks.find((t) => t.id === id);
    if (!task) throw new TaskNotFoundError(idOrPrefix);
    return task;
  }

  private uniqueId(tasks: Task[]): string {
    const existing = new Set(tasks.map((t) => t.id));
    let id = generateId();
    while (existing.has(id)) id = generateId();
    return id;
  }

  private async load(): Promise<StoreFile> {
    return loadTaskFile(this.filePath);
  }

  private async save(data: StoreFile): Promise<void> {
    await writeTaskFile(this.filePath, data);
  }
}
