# review-sandbox

Throwaway sandbox repo for testing AI code review tools. The code here is a small sample project and is not meant for production use. Pull requests in this repo are test fixtures.

## taskly

A tiny task-tracker library plus a CLI, backed by a JSON file.

### Usage

    npm install
    npm run build
    node dist/cli/index.js add "Write the quarterly report" --tag work
    node dist/cli/index.js list
    node dist/cli/index.js start <id>
    node dist/cli/index.js done <id>
    node dist/cli/index.js remove <id>

Tasks are stored in `.taskly.json` in the current directory (override with `--file` or the `TASKLY_FILE` environment variable).

### Development

    npm test
    npm run typecheck

### Layout

- `src/models`: task types and validation
- `src/store`: JSON file persistence
- `src/cli`: argument parsing and command handlers
- `src/utils`: small shared helpers
- `test`: vitest suites
