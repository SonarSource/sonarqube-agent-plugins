---
name: sonar-list-issues
description: Search and filter SonarQube issues for a project, branch, or pull request through MCP or the CLI
argument-hint: "[project-key?] [--severities values] [--statuses values] [--branch name | --pr id] [--file path] [--new-code]"
allowed-tools: Read, Grep, Bash(sonar:*), mcp__sonarqube__search_sonar_issues_in_projects
---

# SonarQube — List Issues

Search and filter issues through MCP, with an authenticated CLI fallback. The CLI always requires `-p <project-key>`.

## Usage

```
sonar-list-issues                                          # issues in the current project
sonar-list-issues my-project                               # issues in a specific project key
sonar-list-issues my-project --severities CRITICAL,BLOCKER # filter by severities
sonar-list-issues my-project --statuses OPEN,CONFIRMED     # filter by status
sonar-list-issues my-project --branch main                 # on a specific branch
sonar-list-issues my-project --pr 42                       # on a pull request
sonar-list-issues my-project --file src/auth/login.py      # for one file
sonar-list-issues my-project --file 'src/auth/login form.py' --new-code
sonar-list-issues my-project --new-code                    # only on new code
```

## Connection

Prefer the available SonarQube MCP tool for each operation. Hosted MCP works independently of the CLI and Docker; do not probe either before an MCP call. Use the authenticated `sonar` CLI in a local shell when the required tool is unavailable or requested detail needs the CLI. Check `sonar auth status` only for that CLI path.

If neither backend is available, offer MCP setup through `sonar-integrate`, including hosted MCP setup without installing the CLI. Ask before changing the connection. If setup is declined, stop. For a configured connection with missing tools, offer `sonar-integrate` for connection and tool-permission diagnostics. Do not run container-runtime probes from this skill. Report call errors precisely; do not treat permission, authentication or project errors as empty results.

## Instructions

### Step 1: Resolve the project key

Use the explicit project key first, then `sonar.projectKey` from the repository's `sonar-project.properties`. If neither supplies a key, ask for the key and wait. A missing key alone does not require integration setup. Do not depend on an MCP default project. Pass the resolved key whenever the operation's schema accepts it, even when that parameter is optional. For file operations, use `<project-key>:<project-relative-path>`; preserve an explicit full file key and ask if it conflicts with an explicit project.

### Step 2: Parse optional flags from the user-provided arguments

| Flag                     | Maps to CLI option |
| ------------------------ | ------------------ |
| `--severities <values>`  | `--severities`     |
| `--statuses <values>`    | `--statuses`       |
| `--branch <name>`        | `--branch`         |
| `--pr <id>`              | `--pull-request`   |
| `--file <path>`          | `--file`           |
| `--new-code`             | `--new-code` (boolean flag, no value) |

`--branch` and `--pr` are mutually exclusive — if both are provided, stop and ask which context to use. `--file` accepts a project-relative path or a unique filename. A directory path selects only that directory's own files, not files in subdirectories. `--new-code` limits results to the new code period and takes no value.

> `sonar list issues` does **not** support filtering by issue type, rule, or tag, nor `--component` or `--resolved` flags. Only the options above (plus `--format`, `--page`, and `--page-size`) exist. For additional filtering, inspect the exposed schema of `mcp__sonarqube__search_sonar_issues_in_projects` and use only the parameters it supports.

### Step 3: Validate CLI arguments

Before building the command, validate each user-supplied value against the following rules. If any value fails validation, stop and tell the user what was rejected and why — do not run the command. Validate the resolved project key (from args or `sonar-project.properties`) against the project-key pattern before running the CLI.

| Argument       | Allowed pattern                                                                       |
| -------------- | ------------------------------------------------------------------------------------- |
| project key    | `^[a-zA-Z0-9_\-\.:]+$`                                                                |
| `--severities` | comma-separated subset of: `INFO`, `MINOR`, `MAJOR`, `CRITICAL`, `BLOCKER`, `HIGH`, `MEDIUM`, `LOW` |
| `--statuses`   | comma-separated subset of: `OPEN`, `CONFIRMED`, `FALSE_POSITIVE`, `ACCEPTED`, `FIXED` |
| `--branch`     | `^[a-zA-Z0-9_\-\./]+$`                                                                |
| `--pr`         | digits only                                                                           |
| `--file`       | non-empty project-relative path or unique name matching `^[a-zA-Z0-9_.][a-zA-Z0-9_\-./ ]*$` (spaces are allowed) |
| `--new-code`   | boolean flag only; reject any supplied value                                           |

Reject unknown flags and missing option values. For `--file`, this conservative pattern rejects shell metacharacters, quotes, and substitutions; explain rejected paths rather than altering them. Preserve accepted paths exactly, including spaces.

### Step 4: Fetch issues

**MCP:** Call `mcp__sonarqube__search_sonar_issues_in_projects` with `projectKeys: [<project-key>]`. Map severity values to the schema's `severities` array, statuses to `issueStatuses`, `--branch` to `branch`, `--pr` to `pullRequest`, and `--new-code` to `inNewCodePeriod: true`. For `--file`, use the component key in `files`, not a raw path. With `--new-code` and a file, supply only that file key when the schema requires exactly one entry across `projectKeys` and `files`; the file key identifies the project.

Inspect the exposed schema. Standard Experience severities (MINOR, MAJOR, CRITICAL) can differ from MCP's MQR severities. Use the CLI for a requested filter the tool cannot express faithfully; if it is unavailable, explain the limitation and ask before changing the filter. Do not silently drop filters. For a full path, build its component key from the resolved project key. A unique filename or directory can require fetching all project issues and selecting matching returned component paths. For a directory, include only its own files, not subdirectories. If uniqueness cannot be established, ask for the full path. Do not broaden the requested scope. Follow returned paging information and report a partial page or server cap. Format MCP results using Step 5.

**CLI fallback:** If the required tool or filter is unavailable, use `sonar list issues`.

Build and run the command using a shell command. **Always** pass **`-p`** with the key resolved in Step 1. Single-quote the validated `--file` value so spaces remain part of one argument; do not interpolate an unvalidated path.

```bash
sonar list issues -p <project-key> --format toon [--severities <values>] [--statuses <values>] [--branch <name> | --pull-request <id>] [--file '<path>'] [--new-code]
```

Only include optional flags that were provided. Emit `--new-code` on its own, without a value.

### Step 5: Format the results

**If issues are found**, present a summary line then a table sorted by severity then line number:

```markdown
## SonarQube Issues — `my-project` (branch: `main`)

Found **12 issue(s)**:

| File                 | Line | Severity  | Rule         | Message                       |
| -------------------- | ---- | --------- | ------------ | ----------------------------- |
| src/auth/login.py    | 12   | 🔴 Blocker | python:S2077 | SQL injection risk            |
| src/utils/helpers.py | 34   | 🟠 High    | python:S2259 | Null dereference              |
| src/api/routes.py    | 67   | 🟡 Medium  | python:S3776 | Cognitive complexity too high |
```

Severity icons (the label depends on the server version):
- 🔴 Blocker
- 🟠 Critical / High
- 🟡 Major / Medium
- 🔵 Minor / Low
- ⚪ Info

**If no issues are found**:

```markdown
## SonarQube Issues — `my-project`

✅ No issues found.
```

### Step 6: Next steps

- To fix a specific issue: *"Ask me to fix `<rule>` at `<file>:<line>`."*
- To check the quality gate: *"Invoke the sonar-quality-gate skill."*
