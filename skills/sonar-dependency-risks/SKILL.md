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

Prefer the available SonarQube MCP tool for each operation. Hosted MCP works independently of the CLI and Docker; do not probe either before an MCP call. Use the authenticated `sonar` CLI in a local shell when the required tool is unavailable or requested detail needs the CLI. Check `sonar auth status` only for that CLI path.

If neither backend is available, offer MCP setup through `sonar-integrate`, including hosted MCP setup without installing the CLI. Ask before changing the connection. If setup is declined, stop. For a configured connection with missing tools, offer `sonar-integrate` for connection and tool-permission diagnostics. Do not run container-runtime probes from this skill. Report call errors precisely; do not treat permission, authentication or project errors as empty results.

For CLI API requests, percent-encode each query value separately and safely quote the complete URL. Do not interpolate unchecked input into shell text. Preserve the selected project and branch or PR context.

## Instructions

### Step 1: Resolve the project key

Use the explicit project key first, then `sonar.projectKey` from the repository's `sonar-project.properties`. If neither supplies a key, ask for the key and wait. A missing key alone does not require integration setup. Do not depend on an MCP default project. Pass the resolved key whenever the operation's schema accepts it, even when that parameter is optional. For file operations, use `<project-key>:<project-relative-path>`; preserve an explicit full file key and ask if it conflicts with an explicit project.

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

If this also fails, report the error and the applicable setup or project-access step.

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
- To check code-level security issues: *"Invoke the sonar-list-issues skill with the project key (or use `sonar.projectKey` in the repo) with filters as needed — `sonar list issues` always requires `-p`."*
