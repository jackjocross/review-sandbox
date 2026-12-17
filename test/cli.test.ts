import { describe, expect, it } from "vitest";
import { parseArgs } from "../src/cli/args.js";
import { formatTaskLine } from "../src/cli/format.js";
import type { Task } from "../src/models/task.js";

describe("parseArgs", () => {
  it("parses commands, positionals and options", () => {
    const parsed = parseArgs(["add", "Write", "report", "--tag", "work,docs", "--json"]);
    expect(parsed.command).toBe("add");
    expect(parsed.positionals).toEqual(["Write", "report"]);
    expect(parsed.options).toEqual({ tag: "work,docs", json: true });
  });

  it("supports --key=value", () => {
    expect(parseArgs(["list", "--status=done"]).options.status).toBe("done");
  });
});

describe("formatTaskLine", () => {
  it("renders status marker, id, title and tags", () => {
    const task: Task = {
      id: "abc12345",
      title: "Ship it",
      status: "in_progress",
      tags: ["work"],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    const line = formatTaskLine(task, new Date("2026-01-01T02:00:00.000Z"));
    expect(line).toBe("[~] abc12345  Ship it  #work  (2h ago)");
  });
});
