---
name: sonar-list-issues
description: Search and filter SonarQube issues for a project, branch, or pull request through MCP or the CLI
argument-hint: "[project-key?] [--severities values] [--statuses values] [--branch name | --pr id] [--file path] [--new-code]"
allowed-tools: Read, Grep, Bash(sonar:*), mcp__sonarqube__search_sonar_issues_in_projects
---

# SonarQube — List Issues

Search and filter issues through MCP or the CLI.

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

Prefer an exposed MCP tool that can express the requested operation and detail. Hosted MCP works independently of the CLI and Docker. Do not probe either before an MCP call, and do not probe container runtimes from these skills. Use an installed, authenticated CLI only when the required MCP tool is unavailable or cannot express requested detail. Do not switch merely because the CLI seems simpler. Check CLI authentication only for a CLI operation. Report access, authentication and tool errors rather than empty results.

If neither backend can serve the request, offer the plugin's `sonar-integrate` skill, including hosted MCP setup without the CLI. Explain that setup can install or upgrade the CLI and write persistent MCP and hook configuration for this agent. Obtain explicit consent before invoking it, including for diagnostics. Stop if setup is declined. After setup, confirm the required tool is available before retrying. Keep diagnosis read-only and inside this skill: inspect exposed MCP tools, or run `sonar auth status` if the CLI is installed.

Preserve the requested project, branch or PR across operations, pages and fallbacks. Do not send branch and PR together. If the MCP tool cannot express the requested context, use the authenticated CLI only if it can preserve that context. If neither path supports it, report the limitation and stop the affected operation. Never substitute the default branch or local project.

## Instructions

### Step 1: Identify the target

A full file key already identifies the project when returned by SonarQube or explicitly identified as such.
For other input, recognize a full key only by the exact resolved project key followed by `:`.
Project keys can contain colons. Never split on the first colon. If the project conflicts or a colon could
belong to either the path or the key, ask for clarification before querying.

Normalize only the path portion: remove leading `./` segments and reject empty paths, absolute paths
(including Windows drive and UNC paths) and any `..` segment. For a specific project-relative file, prepend the resolved
project key and `:` once. Never prefix a full key again.

For an operation that needs a project key, use explicit input first, then `sonar.projectKey` in the applicable repository's `sonar-project.properties`. If neither provides a key, ask for it and wait. Do not rely on an MCP default project, CLI auto-discovery, another configuration file or a guessed project. A missing key alone requires a key question, not setup. Pass the resolved key whenever the operation's exposed schema accepts it, even if optional.

For a project request, always constrain MCP by project or file. Never omit both to discover the project.
Only search across projects when explicitly requested and supported by the tool. Skip local project selection in that case.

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

### Step 3: Validate arguments for CLI calls

Before building the command, validate each user-supplied value against the following rules. If any value fails validation, stop and tell the user what was rejected and why — do not run the command. Validate any project key passed with `-p` against the project-key pattern before running the CLI.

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

Start at item 1 with the exposed MCP tool. Use item 4 only when the tool or a required request parameter is unavailable.

1. **Map filters.** Inspect the schema of `mcp__sonarqube__search_sonar_issues_in_projects`.
   Map `--severities` to `severities`, `--statuses` to `issueStatuses`, `--branch` to `branch`,
   `--pr` to `pullRequest` and `--new-code` to `inNewCodePeriod: true`.
   Standard Experience values such as MINOR, MAJOR and CRITICAL may not match MQR severities.
   If a filter cannot be represented faithfully, go to item 4 without issuing a broader query.
2. **Resolve the component.** For one project, use `projectKeys: [<project-key>]` unless a full key in `files` already scopes the query.
   - For a specific file, pass its full component key in `files`. With `--new-code`, when the schema requires
     exactly one entry across `projectKeys` and `files`, send only the file key in `files`.
   - For a bare filename, retain the project and other filters and match returned issue paths by filename. If more than one path matches, ask for the full project-relative path and wait. This identifies matches in the returned results, not filename uniqueness across the project.
   - For a directory, retain the project and other filters and match the immediate parent of returned file paths only, excluding subdirectories. If the supplied name matches more than one directory path, ask for the full project-relative directory path and wait.
3. **Page through results.** Follow the returned paging metadata. Report any cap or incomplete page.
   Resolve filename or directory ambiguity after collecting the relevant pages. Format matching results using Step 5.
4. **CLI query.** Preserve every filter. Apply item 2’s filename and directory matching rules to returned issue paths as needed.
   If no backend supports the full request, explain the limitation and ask before changing it.
   The CLI targets one project. Always pass the resolved key with `-p`.
   Never substitute a local project for a cross-project search. Convert a full file key to the matching
   project and relative path before Step 3 validation. Single-quote the validated path.

```bash
sonar list issues -p <project-key> --format toon [--severities <values>] [--statuses <values>] [--branch <name> | --pull-request <id>] [--file '<path>'] [--new-code]
```

Keep the resolved scope and include only requested filters. Emit `--new-code` on its own, without a value.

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
