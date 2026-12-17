import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parsePriority } from "../src/models/task.js";
import { TaskStore } from "../src/store/taskStore.js";
import { daysUntil, parseDueDate } from "../src/utils/dates.js";
import { sortTasks } from "../src/utils/sort.js";
import { formatDue } from "../src/cli/format.js";

let dir: string;
let store: TaskStore;
const now = new Date(2026, 2, 10, 8, 45, 0);

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "taskly-"));
  store = new TaskStore(join(dir, "tasks.json"), () => now);
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("parseDueDate", () => {
  it("accepts absolute and relative dates", () => {
    expect(parseDueDate("2026-03-15", now)).toBe("2026-03-15");
    expect(parseDueDate("today", now)).toBe("2026-03-10");
    expect(parseDueDate("tomorrow", now)).toBe("2026-03-11");
    expect(parseDueDate("in 5d", now)).toBe("2026-03-15");
  });

  it("rejects impossible dates", () => {
    expect(() => parseDueDate("2026-02-30", now)).toThrow(/Invalid date/);
    expect(() => parseDueDate("next week", now)).toThrow(/Invalid date/);
  });

  it("counts days until and overdue", () => {
    expect(daysUntil("2026-03-12", now)).toBe(2);
    expect(daysUntil("2026-03-08", now)).toBe(-2);
    expect(formatDue("2026-03-08", now)).toBe("due 2026-03-08 (2d overdue)");
  });
});

describe("priority", () => {
  it("parses names and p-aliases", () => {
    expect(parsePriority("High")).toBe("high");
    expect(parsePriority("p0")).toBe("urgent");
    expect(() => parsePriority("asap")).toThrow(/Unknown priority/);
  });

  it("sorts by priority, then due date", async () => {
    await store.add({ title: "low", priority: "low" });
    await store.add({ title: "urgent later", priority: "urgent", dueDate: "2026-03-20" });
    await store.add({ title: "urgent soon", priority: "urgent", dueDate: "2026-03-11" });
    await store.add({ title: "normal", dueDate: "2026-03-01" });
    const sorted = await store.list({ sort: "priority" });
    expect(sorted.map((t) => t.title)).toEqual(["urgent soon", "urgent later", "normal", "low"]);
  });

  it("sorts by due date with undated tasks last", async () => {
    const a = await store.add({ title: "none" });
    const b = await store.add({ title: "later", dueDate: "2026-04-01" });
    const c = await store.add({ title: "sooner", dueDate: "2026-03-12" });
    expect(sortTasks([a, b, c], "due").map((t) => t.title)).toEqual(["sooner", "later", "none"]);
  });
});

describe("reminders and overdue", () => {
  it("returns reminders whose time has passed", async () => {
    await store.add({ title: "standup", dueDate: "2026-03-10", remindBeforeMinutes: 30 });
    await store.add({ title: "later", dueDate: "2026-03-12", remindBeforeMinutes: 30 });
    const reminders = await store.dueReminders();
    expect(reminders.map((r) => r.task.title)).toEqual(["standup"]);
  });

  it("requires a due date for reminders", async () => {
    await expect(store.add({ title: "x", remindBeforeMinutes: 10 })).rejects.toThrow(/due date/);
  });

  it("lists overdue tasks", async () => {
    await store.add({ title: "old", dueDate: "2026-03-01" });
    await store.add({ title: "future", dueDate: "2026-03-20" });
    expect((await store.list({ overdue: true })).map((t) => t.title)).toEqual(["old"]);
  });
});
