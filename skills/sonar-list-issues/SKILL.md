---
name: sonar-list-issues
description: Search and filter SonarQube issues for a project, branch, or pull request through MCP or the CLI
argument-hint: "[project-key?] [--severities values] [--statuses values] [--branch name | --pr id] [--file path] [--new-code]"
allowed-tools: Read, Grep, Bash(sonar:*), mcp__sonarqube__list_organizations, mcp__sonarqube__search_sonar_issues_in_projects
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

<!-- BEGIN generated connection -->
## Connection

Prefer the available SonarQube MCP tool. Locally, use an installed, authenticated `sonar` CLI
when MCP is unavailable or the CLI gives a simpler or more complete result for the same target.
Never probe container runtimes or require CLI checks for MCP.

Before sending checkout metadata, match the connection to any server and organization specified in
`.sonar-config.json` or `sonar-project.properties`. Skip conflicting connections. If a binding cannot be
verified or the target is ambiguous, ask before querying. Repeat this check when switching backends.

On Cloud, use the connected organization. If unclear, use `list_organizations` or ask which one to use.
Never infer it from a project key. Pass `organization` only when the tool schema accepts it and needs it.

Report access and authentication errors instead of empty results. If neither backend is available,
keep diagnostics read-only: inspect MCP tools or run `sonar auth status` if installed.
Offer `sonar-integrate` only for setup. Explain that it may install or upgrade the CLI and write persistent
MCP and hook configuration. Invoke it only with explicit approval. Stop if declined. Retry after setup.
<!-- END generated connection -->

## Instructions

### Step 1: Identify the target

Use the current project unless the user explicitly requests a cross-project search.
For a cross-project search, skip local project discovery.

When a key is needed, use explicit input first, then `sonar.projectKey` in the applicable `sonar-project.properties`.
Otherwise use an unambiguous `.sonar-config.json` mapping or project discovery on the selected backend.
If the target is still missing or ambiguous, ask for the key and wait. Never guess a default or start setup for a missing key.

If both `--branch` and `--pr` are supplied, stop and ask which to use. Omit both when neither is requested.
Preserve the selected branch or PR across calls, pages and fallbacks. If neither backend supports it,
stop and explain the limitation. Never substitute the default branch.

### Step 2: Validate the path

`--file` accepts only a project-relative path. Before either backend call, reject SonarQube component keys
such as `org_proj:src/Foo.java` and ask for the relative path instead. Remove leading `./` segments, then reject empty or absolute paths
(including Windows drive and UNC paths) and any `..` segment. Preserve spaces. For a bare filename,
resolve a unique project-relative path or ask for one. Never infer uniqueness from a page of issues.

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

| Scope | MCP `search_sonar_issues_in_projects` | CLI `sonar list issues` |
| --- | --- | --- |
| Project | `projectKeys: [key]` | `-p <key>` or current project discovery |
| File | Build `files: ["<key>:<path>"]` only here. Omit `projectKeys`. | `-p <key> --file '<path>'` |
| Directory | Use `projectKeys: [key]` and match the exact parent directory across pages. | `-p <key> --file '<directory>'` |
| Cross-project | Use the requested `projectKeys`. Only omit scope for an explicit organization-wide search without `--new-code`. | Query each named project separately with `-p`. |

Map `--branch`, `--pr`, `--statuses` and `--severities` to `branch`, `pullRequest`, `issueStatuses` and `severities`.
Default to `OPEN` and `CONFIRMED`. For all statuses, explicitly pass every status supported by the target
and backend in MCP `issueStatuses` or CLI `--statuses`. Include `IN_SANDBOX` only on Server when supported.
Check MQR versus Standard severity values.
`--new-code` sets `inNewCodePeriod: true` and requires exactly one entry across `projectKeys` and `files` per call.
For cross-project `--new-code`, query each project separately, page each result and merge by project.
If the project set is unknown, ask which projects to include before querying.

If a filter cannot be represented, use a backend that preserves it or stop and explain. Never widen the query.
Follow paging metadata, report partial results and exclude subdirectories from directory matches.

```bash
sonar list issues [-p <project-key>] --format toon [--severities <values>] [--statuses <values>] [--branch <name> | --pull-request <id>] [--file '<path>'] [--new-code]
```

Pass the validated path unchanged as one quoted argument. Emit `--new-code` without a value.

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
