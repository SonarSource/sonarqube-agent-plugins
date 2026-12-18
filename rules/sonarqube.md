# SonarQube Antigravity Plugin — Agent Context

## What This Plugin Provides

This Antigravity plugin gives the agent SonarQube's code quality and security capabilities through a set of skills backed by the SonarQube MCP server and `sonarqube-cli`. With it, you can analyze code, check project quality, manage issues, and get detailed insights without leaving the chat.

## Integration and Recovery

The `sonar-integrate` skill is a preliminary initialization and recovery skill for the plugin itself. It:

- installs `sonarqube-cli` if missing and updates it to the latest version,
- authenticates the CLI via `sonar auth login` (token stored in system keychain),
- runs `sonar integrate antigravity` to wire secrets scanning hooks, Vortex analysis instructions, Context Augmentation, and MCP configuration.

`sonar run mcp` handles container runtime detection (Docker, Podman, Nerdctl) and auth automatically — no environment variables are needed.

Invoke the `sonar-integrate` skill when another skill surfaces a failure that points to one of the conditions above (missing CLI or incomplete integrate wiring). For a failed or expired login alone, invoke the `sonar-login` skill, which `sonar-integrate` and `sonar-onboard` also use to login. For a missing or outdated CLI alone, invoke the `sonar-install-cli` skill, which they use to install or update it.

## How Users Typically Interact

### Onboarding a Repository
**Example user requests:**
- "Set up SonarQube for this repository"
- "Connect this repo to SonarQube"
- "Find security vulnerabilities in this repo" or "Check this repo's code quality", when it is not linked to a SonarQube project yet
- "Add the other projects of this monorepo to SonarQube"

**What to do:** Invoke the `sonar-onboard` skill end-to-end. It runs `sonar init` to login, select the organization, link an existing SonarQube project or create one bound to the repository (one per folder for a monorepo), and report the result. It offers `sonar-integrate` at the end. Use `sonar-integrate` directly only to wire the agent itself (hooks, MCP Server).

### Finding Projects
**Example user requests:**
- "Show me my SonarQube projects"
- "List all projects in my organization"

**What to do:** Invoke the `sonar-list-projects` skill end-to-end. It runs the `sonarqube-cli` to return project keys needed for other operations.

### Analyzing Code Quality
**Example user requests:**
- "What's the quality gate status of my project?"
- "Check if my project passes quality gates"
- "How is the code quality for project X?"

**What to do:** Invoke the `sonar-quality-gate` skill end-to-end. If the user doesn't know the project key, first invoke the `sonar-list-projects` skill.

### Code Issues and Violations
**Example user requests:**
- "Show me the issues in my project"
- "Find security issues in project X"
- "List all bugs in my codebase"
- "Find all blocker issues in my codebase"

**What to do:** Invoke the `sonar-list-issues` skill end-to-end. It supports severity, status, file or directory (`--file`), new code (`--new-code`), branch, and pull request filters, and always passes `-p <project-key>` to the CLI. Directory filtering includes only the directory's own files. Type, rule, and tag filters are not supported by this CLI command.

### Code Analysis
**Example user requests:**
- "Analyze this code for issues"
- "Check this code for quality problems"
- "Generate a method that does X and analyze it for issues"

**What to do:** Invoke the `sonar-analyze` skill end-to-end. Try `mcp__sonarqube__run_advanced_code_analysis` first. If unavailable or it returns `Vortex is not enabled`, use `mcp__sonarqube__analyze_file_list` (IDE), then `mcp__sonarqube__analyze_code_snippet` if the IDE tool is unavailable. Use the CLI only when no MCP analysis tool is available and no Vortex entitlement error occurred. After an entitlement error with no local MCP tool available, explain that local analysis requires restarting the MCP server with `SONARQUBE_FORCE_LOCAL_ANALYSIS=true` and the `analysis` toolset enabled. Report other errors and stop.

Use the `vortex` toolset for advanced analysis. The `analysis` toolset is required for local snippet recovery.

### Coverage
**Example user requests:**
- "Which files have the worst test coverage?"
- "Show uncovered lines in `src/auth/login.py`"

**What to do:** Invoke the `sonar-coverage` skill end-to-end for both the file list (lowest coverage first) and line-level detail.

### Duplications
**Example user requests:**
- "Which files have duplicated code?"
- "Show duplication blocks in `src/auth/login.py`"

**What to do:** Invoke the `sonar-duplication` skill end-to-end for the duplicated-files list and per-file duplication blocks.

### Architecture
**Example user requests:**
- "Show the current architecture of this project"
- "List architecture deviations and smells"
- "Allow `ui` to depend on `domain`"

**What to do:** Invoke the `sonar-architecture` skill. Use the advertised SonarQube MCP tools or a
compatible CLI. Preview every write and apply only after confirmation. Writes require
Administer Architecture permission.

### Dependency Risks (SCA)
**Example user requests:**
- "Are there any vulnerable dependencies?"
- "Show dependency risks for this project"

**What to do:** Invoke the `sonar-dependency-risks` skill end-to-end (requires SonarQube Advanced Security).

### Dependency Risk Triage
**Example user requests:**
- "Are we vulnerable to this CVE?"
- "Triage the dependency risks"
- "Check whether this vulnerable package is reachable"
- "Prepare SAFE reasons for dependency risks"

**What to do:** Invoke the `sonar-triage-dependency-risks` skill. It assesses reachability and can prepare user-authorized fixes (requires SonarQube Advanced Security).

### Fixing a Specific Issue
**Example user requests:**
- "Fix `python:S2077` in `src/auth/login.py:12`"
- "Remove the unused variable flagged by Sonar"

**What to do:** Invoke the `sonar-fix-issue` skill end-to-end. It looks up the rule, reads the file, and applies a minimal fix.

### Understanding Rules and Metrics
**Example user requests:**
- "What does this rule mean?"
- "Explain rule javascript:S1234"
- "What metrics are available?"
- "Show me code complexity metrics"

**What to do:** No dedicated skill exists for this — call the MCP tools directly: `mcp__sonarqube__show_rule` for rule explanations, `mcp__sonarqube__search_metrics` for available metrics, and `mcp__sonarqube__get_component_measures` for specific metric values.

## Important Parameter Guidelines

### Project Keys

After `sonar integrate antigravity`, MCP tools often **do not require** an explicit project key — the integration stores a default project for the workspace. Resolve a key only when a tool schema requires it, the user targets another project, or a CLI command always needs `-p`:

- If the user provided a project key, use it.
- Otherwise look for `sonar.projectKey` in `sonar-project.properties` at the repo root (or in `pom.xml`, `build.gradle`, `build.gradle.kts`, or `package.json`).
- For CLI commands such as `sonar list issues`, `-p` is always required — invoke the `sonar-list-projects` skill if no key is known.
- When no key is found and the tool allows it, omit `projectKey` and rely on the integration default.

### Branch and Pull Request Context
- Many operations support branch-specific analysis
- If user mentions working on a feature branch, include the branch parameter
- Pull request analysis is available for PR-specific insights

## Common Troubleshooting

### Authentication or MCP Issues
- For login or re-authentication, invoke the `sonar-login` skill
- For agent setup, missing MCP tools, or incomplete wiring, invoke the `sonar-integrate` skill. To connect the repository to a SonarQube project, invoke the `sonar-onboard` skill instead
- Restart the Antigravity session after integrate if MCP tools do not appear

### Project Not Found
- Invoke the `sonar-list-projects` skill to confirm available projects
- Check if user has access to the specific project
- Verify project key spelling and format
