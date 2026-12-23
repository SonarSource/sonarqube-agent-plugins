# SonarQube data-skill policy

## Connection and setup

Prefer an exposed MCP tool that can express the requested operation and detail. Hosted MCP works independently of the CLI and Docker. Do not probe either before an MCP call, and do not probe container runtimes from these skills. Use an installed, authenticated CLI only when the required MCP tool is unavailable or cannot express requested detail. Do not switch merely because the CLI seems simpler. Check CLI authentication only for a CLI operation. Report access, authentication and tool errors rather than empty results.

If neither backend can serve the request, offer the plugin's `sonar-integrate` skill, including hosted MCP setup without the CLI. Explain that setup can install or upgrade the CLI and write persistent MCP and hook configuration for this agent. Obtain explicit consent before invoking it, including for diagnostics. Stop if setup is declined. After setup, confirm the required tool is available before retrying. Keep diagnosis read-only and inside this skill: inspect exposed MCP tools, or run `sonar auth status` if the CLI is installed.

## Project keys

For an operation that needs a project key, use explicit input first, then `sonar.projectKey` in the applicable repository's `sonar-project.properties`. If neither provides a key, ask for it and wait. Do not rely on an MCP default project, CLI auto-discovery, another configuration file or a guessed project. A missing key alone requires a key question, not setup. Pass the resolved key whenever the operation's exposed schema accepts it, even if optional. Task-specific identifier exceptions are described in each skill.

## Analysis context

Preserve the requested project, branch, PR and historical analysis across operations, pages and fallbacks. Do not send branch and PR together. If the MCP tool cannot express the requested context, use the authenticated CLI only if it can preserve that context. If neither path supports it, report the limitation and stop the affected operation. Never substitute the default branch, local project or latest analysis. Do not mix data from different analyses in one report.

## CLI requests

Percent-encode each URL query value separately, keeping parameter separators intact. Safely quote the complete URL as one shell argument. Never interpolate unchecked input into shell text. Preserve accepted values rather than changing them. Apply the task's CLI argument validation and only use commands and parameters supported by the installed CLI.
