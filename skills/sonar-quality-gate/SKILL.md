---
name: sonar-quality-gate
description: Show SonarQube quality gate status for a project — pass/fail and each condition (metric key, threshold, actual value), plus worst-offender breakdowns.
argument-hint: "[project-key?] [--branch name] [--pr id]"
allowed-tools: Read, Grep, Bash(sonar:*), mcp__sonarqube__get_project_quality_gate_status, mcp__sonarqube__get_component_measures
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

## Connection

Follow the shared [connection and setup policy](../../references/data-skills.md#connection-and-setup).
For API calls, follow the shared [CLI request policy](../../references/data-skills.md#cli-requests).
Follow the shared [analysis-context policy](../../references/data-skills.md#analysis-context).

## Instructions

### Step 1: Identify the target

Follow the shared [project-key policy](../../references/data-skills.md#project-keys) for project-key operations.

**Identifier exceptions for gate status:** An `analysisId` alone can identify a historical analysis when the lookup supports it; do not force a project key for that lookup. Never substitute the latest analysis. A `projectId` alone can identify a project when supported. Do not combine `projectId` with branch or PR: first resolve and verify the `projectKey` for that same project, then use the key with the requested context. If the mapping cannot be verified, ask and wait. Do not infer an analyzed commit from a branch name. If identifiers conflict, ask which target to use.

### Step 2: Parse optional filters from the user-provided arguments

| Flag              | CLI option       | MCP parameter |
| ----------------- | ---------------- | ------------------------- |
| `--branch <name>` | `--branch`       | `branch`                   |
| `--pr <id>`        | `--pull-request` | `pullRequest`              |

`--branch` and `--pr` are mutually exclusive — if the user passes both, stop and ask which one they mean. Omit flags/keys not provided. If the MCP tool uses different parameter names, follow the schema exposed by your SonarQube MCP server.

### Step 3: Fetch the quality gate

**MCP:** Use `mcp__sonarqube__get_project_quality_gate_status` for status and conditions with the supported Step 1 identifier: `analysisId` alone, `projectId` alone, or `projectKey` with the selected `branch` or `pullRequest`. Check context support before calling; use the shared fallback rule if the requested branch or PR is unsupported.

**Requested worst offenders:** Use the CLI for offender breakdowns; MCP supplies status and conditions. The CLI must support the same target. If that CLI detail is unavailable, report the gate status and conditions through MCP when possible, explain the missing breakdown and stop. Do not replace the requested breakdown with other MCP metrics or related-skill investigations.

**CLI fallback for status:** Use `sonar quality-gate status` for a project-key target. An `analysisId`-only lookup can instead use `sonar api get "/api/qualitygates/project_status?analysisId=<analysis-id>"` when supported, reading `projectStatus`. Do not send a historical identifier to a command that only queries the latest gate.

Before interpolating a command, validate project keys against `^[a-zA-Z0-9_\-\.:]+$`, branch names against `^[a-zA-Z0-9_\-\./]+$`, and pull request IDs as digits only. Reject invalid values rather than altering them.

```bash
sonar quality-gate status -p <project-key> [--branch <name> | --pull-request <id>] --format json
```

Always pass the resolved project key with `-p` to this command. Parse the JSON output.
If an older CLI lacks the command, resolve the key for the same project before fetching status and conditions from
`sonar api get "/api/qualitygates/project_status?projectKey=<project-key>[&branch=<name>][&pullRequest=<id>]"`
and read `projectStatus`.

The command returns a top-level **`status`** (`OK`, `ERROR`, or other values your server uses) and a **`conditions`** array. Each condition typically includes:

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

MCP and API response envelopes can vary. Read the exposed schema and returned payload; do not assume that a missing field is zero or that missing conditions mean a passing gate. A missing `breakdown` means detail is unavailable, not an error.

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
5. **Breakdown** — Follow Step 3’s requested-worst-offenders rule. Render available CLI entries under their condition using Step 5.

If the quality gate payload is missing or analysis has not run, say so clearly instead of inventing values.

### Step 5: Treat failing conditions by category

Use the metric key to group failures. Apply Step 3’s requested-worst-offenders rule before suggesting any additional investigation.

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
- **Issues & Security** (`violations`, `bugs`, `code_smells`, `reliability_rating`, `sqale_rating`/`new_maintainability_rating`, and — on a CLI new enough to support it — `vulnerabilities`/`security_rating`) — the breakdown is already the actual failing issues (file, line, key, rule, message), usually enough to act on directly. For broader filtering (severities, statuses, other files), hand off to **sonar-list-issues**.
- **Dependency risks** (metric keys starting with `sca_`, e.g. `sca_count_*`, `sca_rating_*`, `sca_severity_*`) — the breakdown is a flat package/version/severity/type list with **no file location**: SCA risks are project-level, not tied to a specific file or line. It reflects unresolved risks already known to the server. For a fresh re-scan of manifests or CVE-level detail, hand off to **sonar-dependency-risks**.

For a requested category, add `--category <coverage|duplications|issues|dependency-risks>` to the Step 3 command
when supported. Use `--top <n>` to limit entries per breakdown.

### Step 6: Deeper metrics (`get_component_measures`)

To investigate **beyond** the gate (e.g. overall coverage, line coverage, bug counts, detailed ratings), use the same target.

For a specified historical `analysisId`, check historical-context support before either backend call. `get_component_measures` does not accept `analysisId`, and the CLI `/api/measures/component` request below cannot select a historical analysis. Skip both for that request and report that historical measures are unavailable. Do not mix the historical gate with latest measures, even when the project and branch match. Use another operation only if its exposed schema demonstrably selects that exact historical analysis.

**MCP:** For a supported current target, call **`mcp__sonarqube__get_component_measures`** with the resolved project key, the same requested branch or PR and the desired `metricKeys`. If context is unsupported, follow the shared fallback rule.

**CLI:** For a supported current target, use the resolved project key and the same branch or PR:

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
