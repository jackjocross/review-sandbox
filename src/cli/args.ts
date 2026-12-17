export interface ParsedArgs {
  command: string | undefined;
  positionals: string[];
  options: Record<string, string | boolean>;
}

/** Minimal argv parser: supports --key value, --key=value and boolean --flag. */
export function parseArgs(argv: string[]): ParsedArgs {
  const positionals: string[] = [];
  const options: Record<string, string | boolean> = {};

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg.startsWith("--")) {
      const body = arg.slice(2);
      const eq = body.indexOf("=");
      if (eq !== -1) {
        options[body.slice(0, eq)] = body.slice(eq + 1);
        continue;
      }
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        options[body] = next;
        i++;
      } else {
        options[body] = true;
      }
    } else {
      positionals.push(arg);
    }
  }

  const [command, ...rest] = positionals;
  return { command, positionals: rest, options };
}

export function optionString(options: ParsedArgs["options"], name: string): string | undefined {
  const value = options[name];
  if (value === undefined) return undefined;
  if (typeof value === "boolean") throw new Error(`--${name} requires a value`);
  return value;
}

export function optionList(options: ParsedArgs["options"], name: string): string[] {
  const value = optionString(options, name);
  if (!value) return [];
  return value.split(",").map((s) => s.trim()).filter(Boolean);
}
