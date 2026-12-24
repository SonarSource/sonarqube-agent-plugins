---
name: sonar-quality-gate
description: Show SonarQube quality gate status for a project — pass/fail and each condition (metric key, threshold, actual value), plus worst-offender breakdowns.
argument-hint: "[project-key?] [--branch name | --pr id]"
allowed-tools: Read, Grep, Bash(sonar:*), mcp__sonarqube__list_organizations, mcp__sonarqube__get_project_quality_gate_status, mcp__sonarqube__get_component_measures
---

# SonarQube — Quality gate

Report the gate status and every returned condition. Include worst offenders when requested. See Step 6 for deeper metrics.

## Usage

```
sonar-quality-gate                       # quality gate for the current project
sonar-quality-gate my-project            # quality gate for a specific project key
sonar-quality-gate my-project --branch release/2.0
sonar-quality-gate my-project --pr 42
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

Percent-encode each query value separately and quote the entire CLI URL. Never interpolate unchecked shell input.

### Step 1: Identify the target

For MCP gate status, a supplied `analysisId` or `projectId` is sufficient when supported. Use that identifier
without asking for a key. Never substitute the current project or latest analysis for a specific analysis.

When a key is needed, use explicit input first, then `sonar.projectKey` in the applicable `sonar-project.properties`.
Otherwise use an unambiguous `.sonar-config.json` mapping or project discovery on the selected backend.
If the target is still missing or ambiguous, ask for the key and wait. Never guess a default or start setup for a missing key.

If both `--branch` and `--pr` are supplied, stop and ask which to use. Omit both when neither is requested.
Preserve the selected branch or PR across calls, pages and fallbacks. If neither backend supports it,
stop and explain the limitation. Never substitute the default branch.

### Step 2: Parse optional filters from the user-provided arguments

| Flag              | CLI option       | MCP parameter |
| ----------------- | ---------------- | ------------------------- |
| `--branch <name>` | `--branch`       | `branch`                   |
| `--pr <id>`        | `--pull-request` | `pullRequest`              |

### Step 3: Fetch the quality gate

**Status and conditions.** Call `mcp__sonarqube__get_project_quality_gate_status` with the Step 1 identifier
(`projectKey`, `projectId` or `analysisId`) and the selected context. If MCP cannot query that target,
use the CLI command below once for the same target and read `qualityGate` from its JSON.

**Worst offenders, only on request.** Reuse the CLI response if available. Otherwise, run the command once
after verifying that the server, organization, project and analysis scope match the MCP result.
If the CLI is unavailable, the target cannot be matched or no breakdown is returned, report the gate and limitation, then stop.

Before running the CLI, validate project keys against `^[a-zA-Z0-9_\-\.:]+$`, branches against
`^[a-zA-Z0-9_\-\./]+$` and PR IDs as digits only. Pass a known key with `-p`.

```bash
sonar quality-gate status [-p <project-key>] [--branch <name> | --pull-request <id>] --all --format json
```

If an older CLI lacks the command or `--all`, report the version limitation and retain any available MCP result.

Use the gate’s `status` and `conditions`. Each condition typically includes:

| Field            | Meaning                                                                 |
| ---------------- | ----------------------------------------------------------------------- |
| `metricKey`      | SonarQube metric identifier for the gate condition                      |
| `status`         | Per-condition result (`OK`, `ERROR`, …)                                 |
| `errorThreshold` | Required bound when the gate defines one (may be absent for some types) |
| `actualValue`    | Value SonarQube compared against the threshold                          |

A failing condition may include a `breakdown` array (Step 5).

**Example (all conditions OK)** — response shape:

```json
{
  "status": "OK",
  "conditions": [
    {
      "metricKey": "reliability_rating",
      "status": "OK",
      "errorThreshold": "2",
      "actualValue": "1"
    },
    {
      "metricKey": "security_rating",
      "status": "OK",
      "errorThreshold": "1",
      "actualValue": "1"
    },
    {
      "metricKey": "new_duplicated_lines_density",
      "status": "OK",
      "errorThreshold": "3",
      "actualValue": "0.0"
    }
  ]
}
```

**Example (failing gate)** — note missing `errorThreshold` on some conditions is normal:

```json
{
  "status": "ERROR",
  "conditions": [
    {
      "metricKey": "new_coverage",
      "status": "ERROR",
      "errorThreshold": "85",
      "actualValue": "82.50562381034781"
    },
    {
      "metricKey": "new_blocker_violations",
      "status": "ERROR",
      "errorThreshold": "0",
      "actualValue": "14"
    },
    {
      "metricKey": "new_sqale_debt_ratio",
      "status": "OK",
      "errorThreshold": "5",
      "actualValue": "0.6562109862671661"
    },
    {
      "metricKey": "reopened_issues",
      "status": "OK",
      "actualValue": "0"
    },
    {
      "metricKey": "open_issues",
      "status": "ERROR",
      "actualValue": "17"
    }
  ]
}
```

Do not interpret missing values as zero or missing conditions as a passing gate.

### Step 4: Format the results

Present a concise report:

1. **Headline** — Map top-level `status` to plain language (e.g. `OK` → passed, `ERROR` → failed). Include the identifier and branch/PR context when known.
2. **Conditions table** — One row per element of `conditions`, columns at minimum:
   - **Metric** — `metricKey` (humanize lightly if you know the name; otherwise keep the key).
   - **Condition status** — `status`.
   - **Threshold** — `errorThreshold` when present; use `—` when absent.
   - **Actual** — `actualValue` when present; use `—` when absent.

Sort so failing conditions (`ERROR` or non-OK, per server rules) appear **before** passing ones.

3. **Ratings** — For keys like `reliability_rating` / `security_rating`, SonarQube often encodes ratings as numeric grades in the API (for example 1 = A, 5 = E). Mention that interpretation when it helps the user.

4. **No extra measures** — Do not call `get_component_measures` inside this skill unless the user explicitly asks for deeper metrics in the same turn. When they need more detail, tell them the next step (see Step 6).
5. **Breakdown** — Only when requested, render entries returned in Step 3 under their condition using the categories in Step 5.

For `NOT_COMPUTED`, a missing analysis or a 404, report that the gate is unavailable for the requested target.
Do not infer a pass or failure from empty conditions or retry against the default branch.

### Step 5: Treat failing conditions by category

Use the metric key to group failures. For additional investigation, suggest the matching skill below.

Example `breakdown` on a failing coverage condition (CLI path):

```json
{
  "metricKey": "new_coverage",
  "status": "ERROR",
  "errorThreshold": "85",
  "actualValue": "82.5",
  "breakdown": [
    { "file": "src/auth/login.py", "coverage": "42.0" },
    { "file": "src/utils/helpers.py", "coverage": "58.3" }
  ]
}
```

Group by metric key:

- **Coverage** (`coverage`, `new_coverage`, `branch_coverage`, `line_coverage`, …) — the breakdown lists the worst files by coverage %. Tell the user which files most need tests. For line-level detail on a specific file, hand off to **sonar-coverage**.
- **Duplications** (`duplicated_lines_density`, `new_duplicated_lines_density`, `duplicated_blocks`, …) — the breakdown lists the worst files, each with its duplicate block count and the peer files it duplicates. Suggest extracting a shared helper. For the full duplication blocks, hand off to **sonar-duplication**.
- **Issues & Security** (`violations`, `bugs`, `code_smells`, `reliability_rating`, `sqale_rating`/`new_maintainability_rating`, and `vulnerabilities`/`security_rating`) — the breakdown is already the actual failing issues (file, line, key, rule, message), usually enough to act on directly. For broader filtering (severities, statuses, other files), hand off to **sonar-list-issues**.
- **Dependency risks** (metric keys starting with `sca_`, e.g. `sca_count_*`, `sca_rating_*`, `sca_severity_*`) — the breakdown is a flat package/version/severity/type list with **no file location**: SCA risks are project-level, not tied to a specific file or line. It reflects unresolved risks already known to the server. For a fresh re-scan of manifests or CVE-level detail, hand off to **sonar-dependency-risks**.

For a requested category, include `--category <coverage|duplications|issues|dependency-risks>` in the same Step 3 call
when supported. Use `--top <n>` to limit entries per breakdown.

### Step 6: Deeper metrics (`get_component_measures`)

To investigate **beyond** the gate (e.g. overall coverage, line coverage, bug counts, detailed ratings), use the same target.

**MCP:** Call **`mcp__sonarqube__get_component_measures`** with the same branch/PR context if applicable, and pass `metricKeys` for the measures you need. Resolve a key only if required by the measures tool for the same target (you can start from the `metricKey` values that failed or from the [SonarQube metric keys](https://docs.sonarsource.com/) documentation).

**CLI:** Use `sonar api` after resolving a project key for the same target. Skip this call if it cannot preserve the requested analysis:

```bash
sonar api get "/api/measures/component?component=<project-key>&metricKeys=<comma-separated-keys>[&branch=<name>][&pullRequest=<id>]"
```

If this also fails, report the specific error and the required connection or access step. Do not invent commands.

### Step 7: Related skills

Only needed for detail beyond what Step 5's breakdown already gave you:

- **sonar-list-issues** — filter issues/security findings by severity, status, or beyond the top entries already shown.
- **sonar-coverage** — line-by-line coverage detail for a specific file.
- **sonar-duplication** — full duplication blocks for a specific file.
- **sonar-dependency-risks** — a fresh dependency-risk scan or deeper CVE detail.
