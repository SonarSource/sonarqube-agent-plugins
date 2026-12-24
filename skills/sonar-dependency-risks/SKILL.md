---
name: sonar-dependency-risks
description: "Read dependency risks from an analyzed SonarQube project, or scan a local checkout for vulnerabilities, malware and license risks. The local scan requires sonarqube-cli."
argument-hint: "[project-key?] [--branch name] [--pr id]"
allowed-tools: Read, Grep, Bash(sonar:*), mcp__sonarqube__list_organizations, mcp__sonarqube__search_dependency_risks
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

Before the first project query, compare available connection metadata with any server or organization
specified for this checkout in `.sonar-config.json` or `sonar-project.properties`.
Skip conflicting connections. If a binding cannot be verified or several targets remain plausible,
ask which target to use before sending checkout metadata. Apply the same check when switching backends.

Prefer the available SonarQube MCP tool. Locally, you can use an installed, authenticated `sonar` CLI
when MCP is unavailable or the CLI gives a simpler or more complete result for the same target.
Infer the environment from context. Never probe container runtimes or require CLI checks for MCP.
Report access and authentication errors instead of empty results.

If neither backend is available, report the problem. Keep diagnostics read-only: inspect exposed MCP tools
or run `sonar auth status` if the CLI is installed.
Offer `sonar-integrate` only for setup. Explain that it may install or upgrade the CLI and write persistent
MCP and hook configuration for this agent. Invoke it only with explicit approval for those changes.
Stop if declined. Retry the request after setup.

Percent-encode each query value separately and quote the entire CLI URL. Never interpolate unchecked shell input.

If the Cloud tool needs `organization`, use the connected organization or discover it with `list_organizations`.
Ask which one to use if ambiguous. Do not infer it from the project key.

## Instructions

### Step 1: Identify the target

When a key is needed, use explicit input first, then `sonar.projectKey` in the applicable `sonar-project.properties`.
Otherwise use an unambiguous `.sonar-config.json` mapping or project discovery on the selected backend.
If the target is still missing or ambiguous, ask for the key and wait. Never guess a default or start setup for a missing key.

Before querying, check that the backend supports the requested branch or PR. Preserve it across pages and drill-downs.
If the tool lacks that parameter, try the other backend for the same project. If neither supports the context,
stop and explain the limitation. Never substitute the default branch.

### Step 2: Parse optional flags from the user-provided arguments

| Flag              | Maps to parameter |
| ----------------- | ----------------- |
| `--branch <name>` | `branch`          |
| `--pr <id>`       | `pullRequest`     |

`--branch` and `--pr` are mutually exclusive — if the user passes both, stop and ask which one they mean. Omit both to use the default branch.

### Step 3: Fetch stored risks

Stored risks require SonarQube Advanced Security.

**MCP:** Call `mcp__sonarqube__search_dependency_risks` with the resolved `projectKey` using the exposed tool schema.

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

**CLI for stored results:** Check `sonar api get --help` for the installed syntax. Use the project key resolved in Step 1.

The same command works on SonarQube Server and SonarQube Cloud — `sonar api` routes the V2 path to the right host:

```bash
sonar api get "/api/v2/sca/issues-releases?projectKey=<project-key>[&branchKey=<name>][&pullRequestKey=<id>]&pageIndex=1&pageSize=50"
```

The SCA REST endpoint uses `branchKey` and `pullRequestKey`; the MCP tool uses `branch` and `pullRequest`. Include only the selected context parameter in either path, never both.

Paginate the same way as the MCP call, using `page.total` from the response to know when you have every result. Each entry in `issuesReleases` carries the risk `key`, `status`, `severity`, `vulnerabilityId`, and the package under `release`.

Report any cap or partial result. If the caller is `sonar-triage-dependency-risks`, return the server, organization (if applicable),
resolved project key and raw findings in retrieval order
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
