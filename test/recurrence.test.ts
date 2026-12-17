import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TaskStore } from "../src/store/taskStore.js";
import { backupTaskFile } from "../src/store/backup.js";
import { nextOccurrence, parseRecurrence } from "../src/utils/recurrence.js";

let dir: string;
let store: TaskStore;
const now = new Date(2026, 0, 31, 10, 0, 0);

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "taskly-"));
  store = new TaskStore(join(dir, "tasks.json"), () => now);
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("nextOccurrence", () => {
  it("advances daily tasks by one day", () => {
    expect(nextOccurrence("2026-01-31", "daily")).toBe("2026-02-01");
  });

  it("clamps monthly tasks to the end of shorter months", () => {
    expect(nextOccurrence("2026-01-31", "monthly")).toBe("2026-02-28");
    expect(nextOccurrence("2026-03-15", "monthly")).toBe("2026-04-15");
    expect(nextOccurrence("2026-12-10", "monthly")).toBe("2027-01-10");
  });

  it("rejects unknown recurrence values", () => {
    expect(parseRecurrence("Weekly")).toBe("weekly");
    expect(() => parseRecurrence("yearly")).toThrow(/Unknown recurrence/);
  });
});

describe("recurring tasks", () => {
  it("creates the next occurrence when a recurring task is completed", async () => {
    const task = await store.add({ title: "Pay rent", dueDate: "2026-01-31", recurrence: "monthly", tags: ["home"] });
    const { task: done, next } = await store.complete(task.id);
    expect(done.status).toBe("done");
    expect(next?.status).toBe("open");
    expect(next?.dueDate).toBe("2026-02-28");
    expect(next?.tags).toEqual(["home"]);
    expect(next?.recurrenceParentId).toBe(task.id);
  });

  it("does not create a next occurrence for one-off tasks", async () => {
    const task = await store.add({ title: "One off", dueDate: "2026-02-01" });
    const { next } = await store.complete(task.id);
    expect(next).toBeUndefined();
  });

  it("requires a due date for recurring tasks", async () => {
    await expect(store.add({ title: "No due", recurrence: "daily" })).rejects.toThrow(/due date/);
  });
});

describe("backupTaskFile", () => {
  it("copies the task file into a dated backup", async () => {
    await store.add({ title: "saved" });
    const backupDir = join(dir, "backups");
    const target = await backupTaskFile(join(dir, "tasks.json"), backupDir, now);
    expect(target).toBe(join(backupDir, "tasks-2026-01-31.json"));
    expect(await readdir(backupDir)).toEqual(["tasks-2026-01-31.json"]);
  });
});
