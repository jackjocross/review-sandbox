import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { Task } from "../models/task.js";

export interface StoreFile {
  version: 1;
  tasks: Task[];
}

/** Reads the task file, returning an empty store when it does not exist yet. */
export async function loadTaskFile(filePath: string): Promise<StoreFile> {
  let raw: string;
  try {
    raw = await readFile(filePath, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return { version: 1, tasks: [] };
    }
    throw err;
  }
  const parsed = JSON.parse(raw) as StoreFile;
  if (parsed.version !== 1 || !Array.isArray(parsed.tasks)) {
    throw new Error(`Unsupported task file format in ${filePath}`);
  }
  return parsed;
}

/** Writes the task file atomically via a temp file and rename. */
export async function writeTaskFile(filePath: string, data: StoreFile): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(data, null, 2) + "\n", "utf8");
  await rename(tmp, filePath);
}
