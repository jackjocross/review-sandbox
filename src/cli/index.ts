#!/usr/bin/env node
import { resolve } from "node:path";
import { isPriority, isTaskStatus, parsePriority } from "../models/task.js";
import { backupTaskFile } from "../store/backup.js";
import { TaskStore } from "../store/taskStore.js";
import { parseRecurrence } from "../utils/recurrence.js";
import { isSortKey } from "../utils/sort.js";
import { optionList, optionString, parseArgs } from "./args.js";
import { formatJson, formatTaskLine, formatTaskList } from "./format.js";

const USAGE = `taskly <command> [options]

Commands:
  add <title> [--tag a,b] [--priority p] [--due d] [--remind N] [--repeat daily|weekly|monthly]
                             Add a task. Priority: low|normal|high|urgent (or p3..p0).
                             Due: YYYY-MM-DD, today, tomorrow or "in Nd". Remind: minutes before 09:00 on the due date.
  list [--all] [--status s] [--tag t] [--priority p] [--overdue] [--sort created|due|priority] [--json]
  reminders [--json]         Show reminders that are due
  start <id>                 Mark a task in progress
  done <id>                  Mark a task done (recurring tasks schedule their next occurrence)
  reopen <id>                Mark a task open again
  edit <id> [--title t] [--tag a,b] [--priority p] [--due d] [--remind N]
  remove <id>                Delete a task
  backup [--dir <path>]      Copy the task file to a dated backup (default dir: backups)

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
      const priority = optionString(options, "priority");
      const remind = optionString(options, "remind");
      const task = await store.add({
        title,
        tags: optionList(options, "tag"),
        priority: priority !== undefined ? parsePriority(priority) : undefined,
        dueDate: optionString(options, "due"),
        remindBeforeMinutes: remind !== undefined ? Number(remind) : undefined,
        recurrence: options.repeat !== undefined ? parseRecurrence(optionString(options, "repeat") ?? "") : undefined,
      });
      out(json ? formatJson(task) : `Added ${task.id}: ${task.title}`);
      return 0;
    }
    case "list": {
      const status = optionString(options, "status");
      if (status !== undefined && !isTaskStatus(status)) {
        throw new Error(`Unknown status "${status}"`);
      }
      const priority = optionString(options, "priority");
      if (priority !== undefined && !isPriority(priority)) {
        throw new Error(`Unknown priority "${priority}"`);
      }
      const sort = optionString(options, "sort");
      if (sort !== undefined && !isSortKey(sort)) {
        throw new Error(`Unknown sort "${sort}". Use created, due or priority`);
      }
      const tasks = await store.list({
        status,
        tag: optionString(options, "tag"),
        priority,
        includeDone: options.all === true,
        overdue: options.overdue === true,
        sort,
      });
      out(json ? formatJson(tasks) : formatTaskList(tasks));
      return 0;
    }
    case "reminders": {
      const reminders = await store.dueReminders();
      if (json) {
        out(formatJson(reminders));
      } else if (reminders.length === 0) {
        out("No reminders due.");
      } else {
        out(reminders.map((r) => `${r.remindAt.toISOString()}  ${formatTaskLine(r.task)}`).join("\n"));
      }
      return 0;
    }
    case "start":
    case "done":
    case "reopen": {
      const id = requireId(positionals, command);
      if (command === "done") {
        const { task, next } = await store.complete(id);
        if (json) {
          out(formatJson(next ? { task, next } : task));
        } else {
          out(formatTaskLine(task));
          if (next) out(`Next occurrence ${next.id} due ${next.dueDate}`);
        }
        return 0;
      }
      const status = command === "start" ? "in_progress" : "open";
      const task = await store.setStatus(id, status);
      out(json ? formatJson(task) : formatTaskLine(task));
      return 0;
    }
    case "edit": {
      const id = requireId(positionals, command);
      const title = optionString(options, "title");
      const tags = options.tag !== undefined ? optionList(options, "tag") : undefined;
      const priority = optionString(options, "priority");
      const remind = optionString(options, "remind");
      const task = await store.update(id, {
        title,
        tags,
        priority: priority !== undefined ? parsePriority(priority) : undefined,
        dueDate: optionString(options, "due"),
        remindBeforeMinutes: remind !== undefined ? Number(remind) : undefined,
      });
      out(json ? formatJson(task) : formatTaskLine(task));
      return 0;
    }
    case "backup": {
      const dir = optionString(options, "dir") ?? "backups";
      const target = await backupTaskFile(file, dir);
      out(`Backed up to ${target}`);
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
