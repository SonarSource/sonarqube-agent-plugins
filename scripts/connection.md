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
