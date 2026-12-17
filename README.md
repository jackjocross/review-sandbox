# review-sandbox

Throwaway sandbox repo for testing AI code review tools. The code here is a small sample project and is not meant for production use. Pull requests in this repo are test fixtures.

## taskly

A tiny task-tracker library plus a CLI, backed by a JSON file.

### Usage

    npm install
    npm run build
    node dist/cli/index.js add "Write the quarterly report" --tag work --priority high --due tomorrow
    node dist/cli/index.js add "Renew passport" --due 2026-04-01 --remind 1440
    node dist/cli/index.js list --sort priority
    node dist/cli/index.js list --overdue
    node dist/cli/index.js reminders
    node dist/cli/index.js start <id>
    node dist/cli/index.js done <id>
    node dist/cli/index.js remove <id>

Tasks are stored in `.taskly.json` in the current directory (override with `--file` or the `TASKLY_FILE` environment variable).

Due dates accept `YYYY-MM-DD`, `today`, `tomorrow` or `in Nd`. Priorities are `low`, `normal`, `high` and `urgent` (or `p3` to `p0`).

### Development

    npm test
    npm run typecheck

### Layout

- `src/models`: task types and validation
- `src/store`: JSON file persistence
- `src/cli`: argument parsing and command handlers
- `src/utils`: date helpers, sorting and ids
- `test`: vitest suites
