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

Prefer an exposed MCP tool that can express the requested operation and detail. Hosted MCP works independently of the CLI and Docker. Do not probe either before an MCP call, and do not probe container runtimes from these skills. Use an installed, authenticated CLI only when the required MCP tool is unavailable or cannot express requested detail. Do not switch merely because the CLI seems simpler. Check CLI authentication only for a CLI operation. Report access, authentication and tool errors rather than empty results.

If neither backend can serve the request, offer the plugin's `sonar-integrate` skill, including hosted MCP setup without the CLI. Explain that setup can install or upgrade the CLI and write persistent MCP and hook configuration for this agent. Obtain explicit consent before invoking it, including for diagnostics. Stop if setup is declined. After setup, confirm the required tool is available before retrying. Keep diagnosis read-only and inside this skill: inspect exposed MCP tools, or run `sonar auth status` if the CLI is installed.

## Instructions

### Step 1: Parse optional search term from the user-provided arguments

- If the user provided a search term (not a flag), use it as the search term for Step 3.

### Step 2: Validate arguments

Before using the CLI with `--query`, validate it matches `^[a-zA-Z0-9_\-\. ]+$`. If it does not, stop and tell the user what was rejected — do not run the command.

### Step 3: Fetch projects

**MCP:** Call `mcp__sonarqube__search_my_sonarqube_projects`. Pass the optional search term as `q` if the exposed schema supports it. No project key or default project is needed. Follow returned pagination, or state the returned page and offer to continue. If the tool cannot express a requested search, use the CLI or filter the complete retrieved project list; never claim a partial search is complete.

**CLI:**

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

No projects found. If you expected results, check the search term and project access.
```

**If the result is paginated** (500 projects returned), note: *"Showing first 500 projects. Use a search term to narrow results."*

### Step 5: Next steps

- To list issues: *"Invoke the sonar-list-issues skill with the selected project key."*
- To check the quality gate: *"Invoke the sonar-quality-gate skill — use the selected project key."*
