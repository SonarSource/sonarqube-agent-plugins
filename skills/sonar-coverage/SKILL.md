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

Prefer an exposed MCP tool that can express the requested operation and detail. Hosted MCP works independently of the CLI and Docker. Do not probe either before an MCP call, and do not probe container runtimes from these skills. Use an installed, authenticated CLI only when the required MCP tool is unavailable or cannot express requested detail. Do not switch merely because the CLI seems simpler. Check CLI authentication only for a CLI operation. Report access, authentication and tool errors rather than empty results.

If neither backend can serve the request, offer the plugin's `sonar-integrate` skill, including hosted MCP setup without the CLI. Explain that setup can install or upgrade the CLI and write persistent MCP and hook configuration for this agent. Obtain explicit consent before invoking it, including for diagnostics. Stop if setup is declined. After setup, confirm the required tool is available before retrying. Keep diagnosis read-only and inside this skill: inspect exposed MCP tools, or run `sonar auth status` if the CLI is installed.

Percent-encode each URL query value separately, keeping parameter separators intact. Safely quote the complete URL as one shell argument. Never interpolate unchecked input into shell text. Preserve accepted values rather than changing them. Apply the task's CLI argument validation and only use commands and parameters supported by the installed CLI.

Preserve the requested project, branch or PR across operations, pages and fallbacks. Do not send branch and PR together. If the MCP tool cannot express the requested context, use the authenticated CLI only if it can preserve that context. If neither path supports it, report the limitation and stop the affected operation. Never substitute the default branch or local project.

## Instructions

### Step 1: Identify the target

A full file key already identifies the project when returned by SonarQube or explicitly identified as such.
For other input, recognize a full key only by the exact resolved project key followed by `:`.
Project keys can contain colons. Never split on the first colon. If the project conflicts or a colon could
belong to either the path or the key, ask for clarification before querying.

Normalize only the path portion: remove leading `./` segments and reject empty paths, absolute paths
(including Windows drive and UNC paths) and any `..` segment. For a relative path, prepend the resolved
project key and `:` once. Never prefix a full key again.

For an operation that needs a project key, use explicit input first, then `sonar.projectKey` in the applicable repository's `sonar-project.properties`. If neither provides a key, ask for it and wait. Do not rely on an MCP default project, CLI auto-discovery, another configuration file or a guessed project. A missing key alone requires a key question, not setup. Pass the resolved key whenever the operation's exposed schema accepts it, even if optional.

### Step 2: Parse optional flags from the user-provided arguments

| Flag           | Meaning                                                                     |
| -------------- | --------------------------------------------------------------------------- |
| `--max <n>`    | Only return files with coverage ≤ n% (maps to `maxCoverage`)                |
| `--pr <id>`    | Analyse a pull request instead of the main branch                           |
| `--file <key>` | Skip the file list and go straight to line-by-line detail for this file key |

### Step 3: Run the appropriate flow

#### Flow A — File list (default, no `--file`)

**MCP:** Call `mcp__sonarqube__search_files_by_coverage`. Pass the resolved `projectKey` using the exposed tool schema.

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
*"Ask me to inspect any of these files for uncovered lines, or invoke the sonar-coverage skill with `--file <file-key>`."*

**CLI:** Use the project key resolved in Step 1.

```bash
sonar api get "/api/measures/component_tree?component=<project-key>&metricKeys=coverage,line_coverage,branch_coverage&qualifiers=FIL&strategy=leaves&s=metric&metricSort=coverage&asc=true[&pullRequest=<id>]"
```

Use `metricKeys`. Read `coverage` from each component's `measures` array. Follow `paging.total` with `p` and `ps` to collect the required files, apply `--max` to numeric coverage values, then sort ascending. Do not count an absent measure as zero. Report partial results or caps. Present the same table format above.

#### Flow B — Line detail (`--file <key>` given, or user asks to inspect a file)

**MCP:** Call `mcp__sonarqube__get_file_coverage_details`:

```json
{
  "key": "<file-key>",
  "pullRequest": "<id>"   // if --pr was given
}
```

Follow the exposed schema for full file keys.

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

**CLI:**

```bash
sonar api get "/api/sources/lines?key=<file-key>[&pullRequest=<id>]"
```

Each returned line has coverage fields (covered/uncovered, branch hit counts) — derive the uncovered-lines list and partially-covered-branches table from those.

If this also fails, report the specific error and the required connection or access step. Do not invent commands.

### Step 4: Next steps

- To write tests for uncovered lines: *"Ask me to add tests for the uncovered lines above."*
- To check for quality issues in the same file: *"Invoke `sonar-list-issues <resolved-project-key> --file <project-relative-file-path>`."* Resolve the project key first if needed. Pass the file path (e.g. `src/auth/login.py`), not the SonarQube component key (`my-project:src/auth/login.py`); quote paths containing spaces.
- To check the quality gate: *"Invoke the sonar-quality-gate skill."*
