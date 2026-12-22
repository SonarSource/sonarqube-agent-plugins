---
name: sonar-dependency-risks
description: "Read dependency risks from an analyzed SonarQube project, or scan a local checkout for vulnerabilities, malware and license risks. The local scan requires sonarqube-cli."
argument-hint: "[project-key?] [--branch name] [--pr id]"
allowed-tools: Read, Grep, Bash(sonar:*), mcp__sonarqube__search_dependency_risks
---

# SonarQube — Dependency Risks

Choose the workflow from the user's request.

- **Scan the current checkout or uncommitted dependency changes:** follow the [local CLI scan](references/cli.md). Use this path only when the user asks for a fresh scan of local files.
- **Read stored risks for a project, application, portfolio, branch or pull request:** follow the instructions below. A request to list dependency risks defaults to this workflow.

## Usage

```
sonar-dependency-risks                    # risks in the current project
sonar-dependency-risks my-project         # risks in a specific project
sonar-dependency-risks my-project --branch feature/auth
sonar-dependency-risks my-project --pr 42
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

Use an explicit project key first. Otherwise, check the applicable `.sonar-config.json` mapping or
`sonar.projectKey` in `sonar-project.properties`. Use discovery on the selected backend when it identifies one matching project.
Ask only if the operation still needs a project and the target is missing or ambiguous. Never guess a default.

Preserve the selected branch or PR across pages and fallbacks. If neither backend supports it, stop and explain. Never substitute the default branch.

### Step 2: Parse optional flags from the user-provided arguments

| Flag              | Maps to parameter |
| ----------------- | ----------------- |
| `--branch <name>` | `branch`          |
| `--pr <id>`       | `pullRequest`     |

`--branch` and `--pr` are mutually exclusive — if the user passes both, stop and ask which one they mean. Omit both to use the default branch.

### Step 3: Fetch stored risks

Stored risks require SonarQube Advanced Security. Call `mcp__sonarqube__search_dependency_risks` with the resolved `projectKey` using the exposed tool schema.

```json
{
  "projectKey": "<project-key>",
  "branch": "<name>",       // if --branch was given
  "pageIndex": 1,
  "pageSize": 50
}
```

For `--pr`, replace `branch` with `pullRequest` and use the SonarQube pull request key as its value. Include at most one of `branch` and `pullRequest`, and omit unused optional fields.

If a page returns 50 results, request the next page with `pageIndex` incremented. Stop when a page contains fewer than 50 results, and combine all pages in the order they were returned.

**CLI fallback for stored results:** If the MCP tool is unavailable and the authenticated CLI is available in a local shell, use the API command below. Check `sonar api get --help` for the installed syntax. Use the project key resolved in Step 1.

The same command works on SonarQube Server and SonarQube Cloud — `sonar api` routes the V2 path to the right host:

```bash
sonar api get "/api/v2/sca/issues-releases?projectKey=<project-key>[&branchKey=<name>][&pullRequestKey=<id>]&pageIndex=1&pageSize=50"
```

The SCA REST endpoint uses `branchKey` and `pullRequestKey`; the MCP tool uses `branch` and `pullRequest`. Include only the selected context parameter in either path, never both.

Paginate the same way as the MCP call, using `page.total` from the response to know when you have every result. Each entry in `issuesReleases` carries the risk `key`, `status`, `severity`, `vulnerabilityId`, and the package under `release`.

Report any cap or partial result. If the caller is `sonar-triage-dependency-risks`, return the resolved project key and raw findings in retrieval order
with any warnings or errors and skip the display steps.

### Step 4: Format the results

**If risks are found**, group by severity and present as a table:

```markdown
## Dependency Risks — `my-project` (branch: `main`)

Found **5 dependency risk(s)**:

### Critical
| Dependency | Version | Risk                  | CVE            |
| ---------- | ------- | --------------------- | -------------- |
| log4j-core | 2.14.1  | Remote code execution | CVE-2021-44228 |

### High
| Dependency       | Version | Risk                          | CVE            |
| ---------------- | ------- | ----------------------------- | -------------- |
| jackson-databind | 2.12.3  | Deserialization vulnerability | CVE-2021-46877 |
| commons-text     | 1.9     | Remote code execution         | CVE-2022-42889 |

### Medium
| Dependency    | Version | Risk              | CVE            |
| ------------- | ------- | ----------------- | -------------- |
| spring-web    | 5.3.18  | DoS vulnerability | CVE-2022-22965 |
| netty-handler | 4.1.68  | SSL/TLS issue     | CVE-2021-43797 |
```

Omit columns that are not present in the response. Omit severity sections that have no risks.

**If no risks are found**:

```markdown
## Dependency Risks — `my-project`

✅ No dependency risks found.
```

### Step 5: Next steps

- To fix a vulnerable dependency: *"Ask me to update `<dependency>` to a safe version."*
- To check the quality gate: *"Invoke the sonar-quality-gate skill (use the resolved project key)."*
- To check code-level security issues: *"Invoke the sonar-list-issues skill with the selected project key."*
