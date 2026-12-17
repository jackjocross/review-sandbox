#!/usr/bin/env node
import { resolve } from "node:path";
import { isTaskStatus } from "../models/task.js";
import { TaskStore } from "../store/taskStore.js";
import { optionList, optionString, parseArgs } from "./args.js";
import { formatJson, formatTaskLine, formatTaskList } from "./format.js";

const USAGE = `taskly <command> [options]

Commands:
  add <title> [--tag a,b]     Add a task
  list [--all] [--status s] [--tag t] [--json]
  start <id>                 Mark a task in progress
  done <id>                  Mark a task done
  reopen <id>                Mark a task open again
  edit <id> [--title t] [--tag a,b]
  remove <id>                Delete a task

Options:
  --file <path>              Task file (default: .taskly.json or $TASKLY_FILE)
`;

export async function run(argv: string[], out: (s: string) => void = console.log): Promise<number> {
  const { command, positionals, options } = parseArgs(argv);
  if (!command || command === "help" || options.help) {
    out(USAGE);
    return command ? 0 : 1;
  }

  const file = optionString(options, "file") ?? process.env.TASKLY_FILE ?? ".taskly.json";
  const store = new TaskStore(resolve(file));
  const json = options.json === true;

  switch (command) {
    case "add": {
      const title = positionals.join(" ");
      const task = await store.add({ title, tags: optionList(options, "tag") });
      out(json ? formatJson(task) : `Added ${task.id}: ${task.title}`);
      return 0;
    }
    case "list": {
      const status = optionString(options, "status");
      if (status !== undefined && !isTaskStatus(status)) {
        throw new Error(`Unknown status "${status}"`);
      }
      const tasks = await store.list({
        status,
        tag: optionString(options, "tag"),
        includeDone: options.all === true,
      });
      out(json ? formatJson(tasks) : formatTaskList(tasks));
      return 0;
    }
    case "start":
    case "done":
    case "reopen": {
      const id = requireId(positionals, command);
      const status = command === "start" ? "in_progress" : command === "done" ? "done" : "open";
      const task = await store.setStatus(id, status);
      out(json ? formatJson(task) : formatTaskLine(task));
      return 0;
    }
    case "edit": {
      const id = requireId(positionals, command);
      const title = optionString(options, "title");
      const tags = options.tag !== undefined ? optionList(options, "tag") : undefined;
      const task = await store.update(id, { title, tags });
      out(json ? formatJson(task) : formatTaskLine(task));
      return 0;
    }
    case "remove": {
      const id = requireId(positionals, command);
      const task = await store.remove(id);
      out(json ? formatJson(task) : `Removed ${task.id}: ${task.title}`);
      return 0;
    }
    default:
      out(`Unknown command "${command}"\n\n${USAGE}`);
      return 1;
  }
}

function requireId(positionals: string[], command: string): string {
  const id = positionals[0];
  if (!id) throw new Error(`"${command}" requires a task id`);
  return id;
}

const isEntryPoint = process.argv[1] !== undefined && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isEntryPoint) {
  run(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (err: unknown) => {
      console.error(err instanceof Error ? err.message : String(err));
      process.exitCode = 1;
    },
  );
}
