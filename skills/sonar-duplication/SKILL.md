---
name: sonar-duplication
description: Find files with code duplications in a SonarQube project and inspect duplication blocks for a file
argument-hint: "[project-key?] [--pr id] [--page-size n] [--page n] [--file key]"
allowed-tools: Read, Grep, Bash(sonar:*), mcp__sonarqube__search_duplicated_files, mcp__sonarqube__get_duplications
---

# SonarQube — Duplication

List files that contain duplicated code in a SonarQube project, then drill into **duplication blocks** for a specific file when needed.

## Usage

```
sonar-duplication                              # all duplicated files in the current project (auto-paginated)
sonar-duplication my-project                   # duplicated files in a specific project
sonar-duplication my-project --pr 42           # same, on a pull request
sonar-duplication my-project --page-size 100 --page 2   # single page of results (manual pagination)
sonar-duplication my-project --file src/auth/login.py   # duplication detail for one file
```

## Connection

Use the exposed SonarQube MCP tool without checking the CLI. Never probe container runtimes.
Use the authenticated `sonar` CLI only if the tool is missing or cannot express the request.
Check `sonar auth status` only for CLI calls. Report access and authentication errors instead of empty results.
If neither backend is available, report the problem. Keep diagnostics read-only: inspect exposed MCP tools
or run `sonar auth status` if the CLI is installed.
Offer `sonar-integrate` only for setup. Explain that it may install or upgrade the CLI and write persistent
MCP and hook configuration for this agent. Invoke it only with explicit approval for those changes.
Stop if declined. Retry the request after setup.

Percent-encode each query value separately and quote the entire CLI URL. Never interpolate unchecked shell input.

## Instructions

### Step 1: Identify the target

A full file key already identifies the project when returned by SonarQube or explicitly identified as such.
For other input, recognize a full key only by the exact resolved project key followed by `:`.
Project keys can contain colons. Never split on the first colon. If the project conflicts or a colon could
belong to either the path or the key, ask for clarification before querying.

Normalize only the path portion: remove leading `./` segments and reject empty paths, absolute paths
(including Windows drive and UNC paths) and any `..` segment. For a relative path, prepend the resolved
project key and `:` once. Never prefix a full key again.

Use an explicit project key first. Otherwise, check the applicable `.sonar-config.json` mapping or
`sonar.projectKey` in `sonar-project.properties`. Use discovery on the selected backend when it identifies one matching project.
Ask only if the operation still needs a project and the target is missing or ambiguous. Never guess a default.

Preserve the selected PR across pages and fallbacks. If neither backend supports it, stop and explain. Never substitute the default branch.

### Step 2: Parse optional flags from the user-provided arguments

| Flag              | Meaning                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------ |
| `--pr <id>`       | Pull request context (maps to `pullRequest`)                                                                 |
| `--page-size <n>` | Results per page for **manual** pagination only; integer 1–500 (maps to `pageSize`)                          |
| `--page <n>`      | Page number for **manual** pagination; starts at **1** (maps to `pageIndex`)                                 |
| `--file <key>`    | Skip the duplicated-files list; fetch duplication blocks for this file (maps to `key` in `get_duplications`) |

**Pagination rule:** By default, call `search_duplicated_files` **without** `pageSize` or `pageIndex` so the MCP server auto-fetches every page of duplicated files (up to **10,000** files). Use `pageSize` and `pageIndex` only when the user asks for a specific page or wants to limit page size. If the user supplies `--page-size` but not `--page`, use `pageIndex` **1**.

### Step 3: Run the appropriate flow

#### Flow A — Duplicated file list (default, no `--file`)

Call `mcp__sonarqube__search_duplicated_files`.

**Default (auto-fetch all pages):**

Pass the resolved `projectKey` using the exposed tool schema.

```json
{
  "projectKey": "<project-key>",
  "pullRequest": "<id>"
}
```

Omit `pullRequest` when `--pr` was not given. Omit `pageSize` and `pageIndex` entirely so all duplicated files are retrieved automatically.

**Manual pagination (single page):**

```json
{
  "projectKey": "<project-key>",
  "pullRequest": "<id>",
  "pageSize": <n>,
  "pageIndex": <n>
}
```

The tool returns **only files that have duplications**. Present results in a table. Include columns the response provides (for example path, duplicated line counts, or density); sort by the strongest duplication signal if multiple metrics exist (for example highest duplicated-lines density or count first).

```markdown
## Duplication — `my-project`

Files with duplications:

| File                 | Duplicated lines (example) |
| -------------------- | -------------------------- |
| src/auth/login.py    | 42                         |
| src/utils/helpers.py | 18                         |
```

If the list is empty: *"No duplicated files were returned for this project/branch/PR."*

Then offer to drill in:

*"Ask me to open duplications for any file, or invoke the sonar-duplication skill with `--file <file-key>`."*

**If `mcp__sonarqube__search_duplicated_files` is unavailable, fall back to `sonar api`.** Use the project key resolved in Step 1.

```bash
sonar api get "/api/measures/component_tree?component=<project-key>&metricKeys=duplicated_lines,duplicated_blocks,duplicated_lines_density&qualifiers=FIL&strategy=leaves[&pullRequest=<id>]"
```

Use `metricKeys`. Manual pagination maps to `&p=<page>&ps=<page-size>`; there's no auto-fetch-all mode, so page yourself up to the 10,000-file cap if needed. Filter out components with all-zero duplication metrics, then present the same table as above.

#### Flow B — Duplication detail (`--file <key>` given, or user asks to inspect a file)

Call `mcp__sonarqube__get_duplications`:

```json
{
  "key": "<file-key>",
  "pullRequest": "<id>"
}
```

Omit `pullRequest` when `--pr` was not given.

> **Permission:** This call requires **Browse** permission on the file’s project. If the tool returns a permission or authorization error, tell the user they need the **Browse** role on the project and that they may need a role with code-view access.

Present duplication **blocks** from the response: for each block, show ranges, sibling copies, or other fields returned by the API so the user can see where code is duplicated.

```markdown
## Duplication detail — `src/auth/login.py`

### Block 1
- Lines 10–24 (example) duplicated in `src/other/helper.py` lines 30–44
...
```

If the file has no duplications in the response, say: *"No duplications were reported for this file."*

**If `mcp__sonarqube__get_duplications` is unavailable, fall back to `sonar api`:**

```bash
sonar api get "/api/duplications/show?key=<file-key>[&pullRequest=<id>]"
```

Omit `pullRequest` when `--pr` was not given. The same **Browse** permission requirement applies. Present the returned blocks in the same format as above.

If this also fails, report the specific error and the required connection or access step. Do not invent commands.

### Step 4: Next steps

- To refactor: *"Ask me to extract a shared helper or consolidate the duplicated regions."*
- To scan the same file for issues: *"Invoke the sonar-analyze skill with `<file>`."*
- To check the quality gate (e.g. `new_duplicated_lines_density`): *"Invoke the sonar-quality-gate skill."*
