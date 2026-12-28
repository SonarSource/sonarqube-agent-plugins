---
name: sonar-fix-issue
description: Fix a specific SonarQube issue in code by rule key and location
argument-hint: "[rule-key] [file-path:line]"
allowed-tools: Read, Edit, Bash(sonar:*), mcp__sonarqube__list_organizations, mcp__sonarqube__show_rule
---

# SonarQube — Fix Issue

Fix a code quality or security issue identified by SonarQube.

## Usage

```
sonar-fix-issue java:S1481 src/main/java/MyClass.java:42
sonar-fix-issue python:S2077 src/auth/login.py
sonar-fix-issue Remove unused variable in MyClass.java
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

### Step 1: Identify the issue

Parse the user-provided arguments for:
- A rule key (e.g. `java:S1481`, `python:S2077`)
- A file path and optional line number (e.g. `src/auth/login.py:34`)
- Or a plain-language description if no rule key is given

If neither a rule key nor a file path can be determined, ask: *"Which rule and file should I fix?"*

### Step 2: Look up the rule (if a key was given)

Rule lookup is independent of the project. Use the rule key without a project key.

- **MCP:** Call `mcp__sonarqube__show_rule`.
- **CLI:** Run `sonar api get "/api/rules/show?key=<rule-key>"`. On Cloud, append `&organization=<organization-key>` inside the quotes.

Read the description, rationale and remediation guidance before editing. If lookup fails, stop rather than guessing the rule.

### Step 3: Read the file

Read the full file content. If a line number was given, focus analysis around that line
but read the whole file to understand context.

### Step 4: Apply the fix

- Make the **minimal change** that resolves the rule violation
- Do not refactor surrounding code or fix unrelated issues
- Preserve existing behaviour — the fix must not change what the code does

### Step 5: Explain the change

After editing, briefly explain:
- What the violation was
- Why the rule flags it
- What was changed and why it resolves the issue

### Step 6: Suggest next steps

- *"Invoke the sonar-analyze skill with `<file>` to confirm no new issues were introduced."*
- *"Invoke sonar-list-issues to find related issues."*
