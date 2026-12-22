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

Prefer the available SonarQube MCP tool. Locally, you can use an installed, authenticated `sonar` CLI
when MCP is unavailable or the CLI gives a simpler or more complete result for the same target.
Infer the environment from context. Never probe container runtimes or require CLI checks for MCP.
Report access and authentication errors instead of empty results.

If neither backend is available, report the problem. Keep diagnostics read-only: inspect exposed MCP tools
or run `sonar auth status` if the CLI is installed.
Offer `sonar-integrate` only for setup. Explain that it may install or upgrade the CLI and write persistent
MCP and hook configuration for this agent. Invoke it only with explicit approval for those changes.
Stop if declined. Retry the request after setup.

## Instructions

### Step 1: Identify the target

A full file key already identifies the project when returned by SonarQube or explicitly identified as such.
For other input, recognize a full key only by the exact resolved project key followed by `:`.
Project keys can contain colons. Never split on the first colon. If the project conflicts or a colon could
belong to either the path or the key, ask for clarification before querying.

Normalize only the path portion: remove leading `./` segments and reject empty paths, absolute paths
(including Windows drive and UNC paths) and any `..` segment. For a specific project-relative file, prepend the resolved
project key and `:` once. Never prefix a full key again.

Use an explicit project key first. Otherwise, check the applicable `.sonar-config.json` mapping or
`sonar.projectKey` in `sonar-project.properties`. Use discovery on the selected backend when it identifies one matching project.
Ask only if the operation still needs a project and the target is missing or ambiguous. Never guess a default.

For a project request, always constrain MCP by project or file. Never omit both to discover the project.
Only search across projects when explicitly requested and supported by the tool. Skip local project selection in that case.

Preserve the selected branch or PR across pages and fallbacks. If neither backend supports it, stop and explain. Never substitute the default branch.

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

For a local CLI query, go directly to item 4. For MCP, start at item 1.

1. **Map filters.** Inspect the schema of `mcp__sonarqube__search_sonar_issues_in_projects`.
   Map `--severities` to `severities`, `--statuses` to `issueStatuses`, `--branch` to `branch`,
   `--pr` to `pullRequest` and `--new-code` to `inNewCodePeriod: true`.
   Standard Experience values such as MINOR, MAJOR and CRITICAL may not match MQR severities.
   If a filter cannot be represented faithfully, go to item 4 without issuing a broader query.
2. **Resolve the component.** For one project, use `projectKeys: [<project-key>]` unless a full key in `files` already scopes the query.
   - For a specific file, pass its full component key in `files`. With `--new-code`, when the schema requires
     exactly one entry across `projectKeys` and `files`, send only the file key in `files`.
   - For a filename or directory, keep the project and other filters, then match returned component paths across all pages.
     Match a filename to one unique path. For a directory, match the immediate parent only, excluding subdirectories.
     If uniqueness is uncertain, ask for the full path.
3. **Page through results.** Follow the returned paging metadata. Report any cap or incomplete page.
   Never infer uniqueness from a partial list. Format matching results using Step 5.
4. **CLI query.** Preserve every filter.
   If no backend supports the full request, explain the limitation and ask before changing it.
   The CLI targets one project. Pass a known key with `-p` or let the CLI discover the current project.
   Never substitute a local project for a cross-project search. Convert a full file key to the matching
   project and relative path before Step 3 validation. Single-quote the validated path.

```bash
sonar list issues [-p <project-key>] --format toon [--severities <values>] [--statuses <values>] [--branch <name> | --pull-request <id>] [--file '<path>'] [--new-code]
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
