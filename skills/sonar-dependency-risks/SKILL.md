---
name: sonar-dependency-risks
description: "Read dependency risks from an analyzed SonarQube project, or scan a local checkout for vulnerabilities, malware and license risks. The local scan requires sonarqube-cli."
argument-hint: "[project-key?] [--branch name] [--pr id]"
allowed-tools: Read, Grep, Bash(docker ps:*), Bash(podman ps:*), Bash(nerdctl ps:*), Bash(sonar:*)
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

## Prerequisites

Reading stored risks requires SonarQube Advanced Security and a connection to the project. Prefer the connected SonarQube MCP tool `search_dependency_risks` when the session exposes it.

If the MCP tool is unavailable, use the stored-results CLI fallback in Step 3 when a local shell and an authenticated CLI are available. Otherwise, offer setup through the plugin's `sonar-integrate` skill. In a cloud agent or a session without a local shell, use its [hosted MCP setup](../sonar-integrate/references/cloud.md) for SonarQube Cloud. With a local shell, use its local setup. After setup, confirm the applicable tool is available before resuming.

If the connection is already configured but the tool is missing, check the tool permissions and connection status. For a local MCP configuration that runs in a container, check the configured container runtime. If a call fails, report the specific error, such as missing Advanced Security, project access or an unknown project key.

## Instructions

### Step 1: Resolve the project key (only when needed)

MCP tools sometimes **do not require** `projectKey` after the sonar-integrate skill has stored the default project for this workspace. Resolve a key only when you must pass it (tool schema requires it, or the user targets another project):

- If the user provided a project key, use it.
- Otherwise look for `sonar.projectKey` in `sonar-project.properties` at the repo root.
- If still not found, **omit `projectKey`** in MCP calls and rely on the integration default.

### Step 2: Parse optional flags from the user-provided arguments

| Flag              | Maps to parameter |
| ----------------- | ----------------- |
| `--branch <name>` | `branch`          |
| `--pr <id>`       | `pullRequest`     |

`--branch` and `--pr` are mutually exclusive — if the user passes both, stop and ask which one they mean. Omit both to use the default branch.

### Step 3: Call the SonarQube MCP tool `search_dependency_risks`

Pass the resolved `projectKey` if the tool accepts it. Omit it when the tool applies a configured default for the requested project. If the tool requires a key and Step 1 could not resolve one, ask for it.

```json
{
  "projectKey": "<when applicable>",
  "branch": "<name>",       // if --branch was given
  "pageIndex": 1,
  "pageSize": 50
}
```

For `--pr`, replace `branch` with `pullRequest` and use the SonarQube pull request key as its value. Omit `projectKey` from the payload when the integration default applies. Include at most one of `branch` and `pullRequest`, and omit unused optional fields.

If a page returns 50 results, request the next page with `pageIndex` incremented. Stop when a page contains fewer than 50 results, and combine all pages in the order they were returned.

**CLI fallback for stored results:** If the MCP tool is unavailable and the authenticated CLI is available in a local shell, use the API command below. Check `sonar api get --help` for the installed syntax. This path needs an explicit project key. If Step 1 did not resolve one, ask for it or use `sonar-list-projects`.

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
- To check the quality gate: *"Invoke the sonar-quality-gate skill (add a project key only if you are not using the integration default)."*
- To check code-level security issues: *"Invoke the sonar-list-issues skill with the project key (or use `sonar.projectKey` in the repo) with filters as needed — `sonar list issues` always requires `-p`."*
