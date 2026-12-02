# Local CLI integration

Guide the user through installing **sonarqube-cli** if needed, signing in, and setting up SonarQube for their agent. If this skill was invoked during an explicit SonarQube task, keep the original request, repository, and analysis scope in context so you can return to it.

For a blocked check that only needs CLI credentials, use the sonar-login skill in **authentication-only** mode and resume the check. Continue with agent setup or repair when the user asks for it or approves the specific changes. For MCP recovery, confirm the current agent and explain that setup can change its global MCP configuration and install persistent secrets and analysis hooks.

### Step 1 — Check the CLI and the current agent

Run `sonar --version`. If the CLI is missing or the user requests an update, invoke the sonar-install-cli skill. On **not installed**, follow [hosted MCP setup](cloud.md) using this local agent's MCP configuration and stop the local flow.

For Factory Droid and Kiro, use the sonar-login skill in authentication-only mode. In Factory Droid, reuse the user-scoped `sonarqube` MCP entry or add it with command `sonar` and arguments `["run", "mcp"]`. In Kiro, enable the SonarQube power if needed. Then continue with the original request.

For other agents, run `sonar system status --format json`. Find your agent's subcommand ID in `pendingIntegrations` (`claude`, `copilot`, `codex`, `cursor`, `antigravity`, `devin`, `pi`, or `opencode`). A matching entry means the agent already has setup in progress. An older CLI without this report uses the manual flow in Steps 2 and 3. If a previously available status check fails or returns unreadable data, report the error before making installation changes.

### Step 2 — Sign in

Invoke the sonar-login skill. Pass it the current agent's pending entry if present so it can guide the user to the prepared connection. For setup or repair limited to this agent, use authentication-only mode. A normal login can activate all agents prepared for the same connection, so use it for prepared setup only if the user agrees to that scope. Continue once this agent can use the requested login. If the user signed in successfully but this agent still uses environment overrides, ask them to restart or resume in the environment with the saved login. Give them a short prompt to resume the original request in the same repository with the same scope. If the user declines, stop and tell them they can pick up setup later.

### Step 3 — Check that integration finished

For CLI-managed agents, read `sonar system status --format json` again after sign-in. Use `claude-code` and `copilot-cli` when looking for Claude Code and Copilot CLI in the installed `integrations` list. For other agents, the installed IDs match their subcommand IDs.

- **Still preparing.** If the prepared entry remains, verify the saved login matches the prepared connection. With approval for this agent, ask the user to run `sonar integrate <agent>` in their terminal and check status again.
- **Already integrated.** Reuse the current setup unless the user requested reconfiguration or approved an MCP repair. In either of those cases, ask the user to run `sonar integrate <agent>` in their terminal and use the customization choices to preserve their existing feature preferences while repairing MCP.
- **New agent.** With approval for this agent, run `sonar integrate <agent> --non-interactive` with its subcommand ID. On an older CLI, use the same sign-in-then-integrate flow and reuse any installed integration the CLI reports.
- **Activation could not be confirmed.** If a previously pending entry disappears without an installed integration, or status cannot be read after preparation was detected, tell the user and stop.

### Step 4 — Continue the original request

If the original request can run with the authenticated CLI, continue with the same repository, files, and scope. Otherwise, address the prerequisite blocking the request.

- After a fresh setup or repair, check `sonar system status` for MCP readiness and relay any relevant recommendation. In Cursor, ask the user to enable `sonarqube` in **Customize**. If OpenCode analysis plugins are inactive, ask the user to upgrade to OpenCode 2.0 or later.
- If SonarQube cannot resolve the requested project, use the project key the user supplied for the check. If it needs a binding, offer `sonar link` to select an existing project. Use the sonar-onboard skill when the user wants to onboard the repository.
- If the current session needs to reload its configuration, ask the user to restart or reload the agent. Give them a short prompt they can use to resume the original request with the same scope.

For an explicit setup request, summarize sign-in, integration status, and any remaining action. For a check that prompted setup, return to the check and report its result. An empty findings list is a successful result when analysis actually ran. If analysis was skipped or failed, explain why and how to continue.
