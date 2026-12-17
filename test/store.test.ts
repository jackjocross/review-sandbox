import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TaskStore } from "../src/store/taskStore.js";

let dir: string;
let store: TaskStore;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "taskly-"));
  let tick = 0;
  store = new TaskStore(join(dir, "tasks.json"), () => new Date(Date.UTC(2026, 0, 1, 0, 0, tick++)));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("TaskStore", () => {
  it("starts empty when the file does not exist", async () => {
    expect(await store.list()).toEqual([]);
  });

  it("adds a task with normalized title and tags", async () => {
    const task = await store.add({ title: "  Buy   milk ", tags: ["Home", "home", "errands"] });
    expect(task.title).toBe("Buy milk");
    expect(task.tags).toEqual(["errands", "home"]);
    expect(task.status).toBe("open");
  });

  it("rejects an empty title", async () => {
    await expect(store.add({ title: "   " })).rejects.toThrow(/empty/);
  });

  it("hides done tasks unless includeDone is set", async () => {
    const a = await store.add({ title: "a" });
    await store.add({ title: "b" });
    await store.setStatus(a.id, "done");
    expect((await store.list()).map((t) => t.title)).toEqual(["b"]);
    expect((await store.list({ includeDone: true })).map((t) => t.title)).toEqual(["a", "b"]);
  });

  it("finds tasks by id prefix and removes them", async () => {
    const a = await store.add({ title: "a" });
    const found = await store.get(a.id.slice(0, 4));
    expect(found.id).toBe(a.id);
    await store.remove(a.id);
    await expect(store.get(a.id)).rejects.toThrow(/not found/);
  });

  it("persists across store instances", async () => {
    await store.add({ title: "persisted" });
    const again = new TaskStore(join(dir, "tasks.json"));
    expect((await again.list()).map((t) => t.title)).toEqual(["persisted"]);
  });
});
