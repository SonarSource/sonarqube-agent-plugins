---
name: sonar-list-projects
description: List SonarQube projects accessible to the current user
argument-hint: "[search-query]"
allowed-tools: Read, Bash(sonar:*), mcp__sonarqube__search_my_sonarqube_projects
---

# SonarQube — List Projects

List SonarQube projects accessible to the authenticated user. Useful for discovering project keys before running other skills.

## Usage

```
sonar-list-projects                      # list all accessible projects
sonar-list-projects my-project              # search by name or key
```

## Connection

Prefer the available SonarQube MCP tool for each operation. Hosted MCP works independently of the CLI and Docker; do not probe either before an MCP call. Use the authenticated `sonar` CLI in a local shell when the required tool is unavailable or requested detail needs the CLI. Check `sonar auth status` only for that CLI path.

If neither backend is available, offer MCP setup through `sonar-integrate`, including hosted MCP setup without installing the CLI. Ask before changing the connection. If setup is declined, stop. For a configured connection with missing tools, offer `sonar-integrate` for connection and tool-permission diagnostics. Do not run container-runtime probes from this skill. Report call errors precisely; do not treat permission, authentication or project errors as empty results.

## Instructions

### Step 1: Parse optional search term from the user-provided arguments

- If the user provided a search term (not a flag), pass it as `--query`.

### Step 2: Validate arguments

If a `--query` search term was provided, validate it matches `^[a-zA-Z0-9_\-\. ]+$`. If it does not, stop and tell the user what was rejected — do not run the command.

### Step 3: Fetch projects

**MCP:** Call `mcp__sonarqube__search_my_sonarqube_projects`. Pass the optional search term as `q` if the exposed schema supports it. No project key or default project is needed. Follow returned pagination, or state the returned page and offer to continue. If the tool cannot express a requested search, use the CLI or filter the complete retrieved project list; never claim a partial search is complete.

**CLI fallback:** If the tool is unavailable, run `sonar list projects`.

Build and run the command using a shell command:

```bash
sonar list projects [--query <search-term>]
```

Only include `--query` if a search term was provided. Single-quote the validated search term so spaces remain part of one argument.

### Step 4: Format the results

**If projects are found**:

```markdown
## SonarQube Projects

Found **8 project(s)**:

| Project key       | Name            |
| ----------------- | --------------- |
| my-org_backend    | Backend Service |
| my-org_frontend   | Frontend App    |
| my-org_shared-lib | Shared Library  |
```

**If no projects are found**:

```markdown
## SonarQube Projects

No projects found. If you expected results, check your authentication with `sonar auth status`.
```

**If the result is paginated** (500 projects returned), note: *"Showing first 500 projects. Use a search term to narrow results."*

### Step 5: Next steps

- To list issues: *"Invoke the sonar-list-issues skill with the project key, or ensure `sonar.projectKey` is in `sonar-project.properties` — the CLI always requires `-p`."*
- To check the quality gate: *"Invoke the sonar-quality-gate skill — use the selected project key."*
