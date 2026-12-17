import { exec } from "node:child_process";
import { promisify } from "node:util";
import { toDateOnly } from "../utils/dates.js";

const execAsync = promisify(exec);

/**
 * Copies the task file into `backupDir`, naming the copy by date, e.g.
 * `tasks-2026-03-10.json`. Creates the directory if needed.
 */
export async function backupTaskFile(filePath: string, backupDir: string, now: Date = new Date()): Promise<string> {
  const target = `${backupDir}/tasks-${toDateOnly(now)}.json`;
  await execAsync(`mkdir -p "${backupDir}"`);
  await execAsync(`cp "${filePath}" "${target}"`);
  return target;
}
