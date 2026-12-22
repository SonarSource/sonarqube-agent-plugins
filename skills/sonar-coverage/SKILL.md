---
name: sonar-coverage
description: Find files with low test coverage and inspect uncovered lines in a SonarQube project
argument-hint: "[project-key?] [--max n] [--file key] [--pr id]"
allowed-tools: Read, Grep, Bash(sonar:*), mcp__sonarqube__search_files_by_coverage, mcp__sonarqube__get_file_coverage_details
---

# SonarQube — Coverage

Identify files with insufficient test coverage and pinpoint the exact lines that need tests.

## Usage

```
sonar-coverage                              # worst-covered files in the current project
sonar-coverage my-project                   # worst-covered files in a specific project
sonar-coverage my-project --max 50          # only files with coverage <= 50%
sonar-coverage my-project --file src/auth/login.py  # line-by-line detail for one file
```

## Connection

Prefer the available SonarQube MCP tool for each operation. Hosted MCP works independently of the CLI and Docker; do not probe either before an MCP call. Use the authenticated `sonar` CLI in a local shell when the required tool is unavailable or requested detail needs the CLI. Check `sonar auth status` only for that CLI path.

If neither backend is available, offer MCP setup through `sonar-integrate`, including hosted MCP setup without installing the CLI. Ask before changing the connection. If setup is declined, stop. For a configured connection with missing tools, offer `sonar-integrate` for connection and tool-permission diagnostics. Do not run container-runtime probes from this skill. Report call errors precisely; do not treat permission, authentication or project errors as empty results.

For CLI API requests, percent-encode each query value separately and safely quote the complete URL. Do not interpolate unchecked input into shell text. Preserve the selected project and branch or PR context.

## Instructions

### Step 1: Resolve the project key

Use the explicit project key first, then `sonar.projectKey` from the repository's `sonar-project.properties`. If neither supplies a key, ask for the key and wait. A missing key alone does not require integration setup. Do not depend on an MCP default project. Pass the resolved key whenever the operation's schema accepts it, even when that parameter is optional. For file operations, use `<project-key>:<project-relative-path>`; preserve an explicit full file key and ask if it conflicts with an explicit project.

### Step 2: Parse optional flags from the user-provided arguments

| Flag           | Meaning                                                                     |
| -------------- | --------------------------------------------------------------------------- |
| `--max <n>`    | Only return files with coverage ≤ n% (maps to `maxCoverage`)                |
| `--pr <id>`    | Analyse a pull request instead of the main branch                           |
| `--file <key>` | Skip the file list and go straight to line-by-line detail for this file key |

### Step 3: Run the appropriate flow

#### Flow A — File list (default, no `--file`)

Call `mcp__sonarqube__search_files_by_coverage`. Pass the resolved `projectKey` using the exposed tool schema.

```json
{
  "projectKey": "<project-key>",
  "maxCoverage": <n>,       // if --max was given
  "pullRequest": "<id>",    // if --pr was given
  "pageSize": 20
}
```

Omit unused optional fields. Follow returned pagination when more files are needed; state any result limit.

Present results as a table sorted by coverage ascending:

```markdown
## Coverage — `my-project`

Files with lowest coverage (worst first):

| File                | Coverage |
| ------------------- | -------- |
| src/auth/login.py   | 12.5%    |
| src/utils/crypto.py | 23.0%    |
| src/api/routes.py   | 41.8%    |
```

If no files are returned (all files exceed the threshold), say: *"All files meet the coverage threshold."*

Then offer to drill in:
*"Ask me to inspect any of these files for uncovered lines, or invoke the sonar-coverage skill with `--file <file-key>` (use the resolved project key)."*

**If `mcp__sonarqube__search_files_by_coverage` is unavailable, fall back to `sonar api`.** Use the project key resolved in Step 1.

```bash
sonar api get "/api/measures/component_tree?component=<project-key>&metricKeys=coverage,line_coverage,branch_coverage&qualifiers=FIL&strategy=leaves&s=metric&metricSort=coverage&asc=true[&pullRequest=<id>]"
```

Use `metricKeys`. Read `coverage` from each component's `measures` array. Follow `paging.total` with `p` and `ps` to collect the required files, apply `--max` to numeric coverage values, then sort ascending. Do not count an absent measure as zero. Report partial results or caps. Present the same table format above.

#### Flow B — Line detail (`--file <key>` given, or user asks to inspect a file)

Call `mcp__sonarqube__get_file_coverage_details`:

```json
{
  "key": "<file-key>",
  "pullRequest": "<id>"   // if --pr was given
}
```

The file key format is `<projectKey>:<path>`, e.g. `my-project:src/auth/login.py`.
If the user provides a path, prepend the resolved project key. Follow the exposed schema for full file keys.

Present uncovered and partially covered lines:

```markdown
## Coverage Detail — `src/auth/login.py`

Overall coverage: **12.5%**

### Uncovered lines
Lines with no test coverage: 14, 15, 23, 45–52, 67

### Partially covered branches
| Line | Covered branches | Total branches |
| ---- | ---------------- | -------------- |
| 30   | 1                | 2              |
| 61   | 0                | 2              |
```

If the file is fully covered, say: *"All lines in this file are covered."*

**If `mcp__sonarqube__get_file_coverage_details` is unavailable, fall back to `sonar api`:**

```bash
sonar api get "/api/sources/lines?key=<file-key>[&pullRequest=<id>]"
```

Each returned line has coverage fields (covered/uncovered, branch hit counts) — derive the uncovered-lines list and partially-covered-branches table from those.

If this also fails, report the specific error and the required connection or access step. Do not invent commands.

### Step 4: Next steps

- To write tests for uncovered lines: *"Ask me to add tests for the uncovered lines above."*
- To check for quality issues in the same file: *"Invoke `sonar-list-issues <resolved-project-key> --file <project-relative-file-path>`."* Resolve the project key first if needed. Pass the file path (e.g. `src/auth/login.py`), not the SonarQube component key (`my-project:src/auth/login.py`); quote paths containing spaces.
- To check the quality gate: *"Invoke the sonar-quality-gate skill (use the resolved project key)."*
