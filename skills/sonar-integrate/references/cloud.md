# Hosted MCP setup

Before you start, tell the user in one sentence that this sets up the SonarQube MCP Server only, and that hooks such as secrets scanning and Vortex analysis need the SonarQube CLI in a coding agent on their machine. Do not offer to switch setups.

## Choose the deployment

Use the deployment already specified by the user. Otherwise, show a single-choice selector with exactly these four options, using the **Deployment** column as the labels:

| Deployment | MCP URL |
| --- | --- |
| SonarQube Cloud EU | `https://api.sonarcloud.io/mcp` |
| SonarQube Cloud US | `https://api.sonarqube.us/mcp` |
| SonarQube Cloud AU | `https://api.sonarqube.au/mcp` |
| SonarQube Server   | Not supported: requires the SonarQube CLI |

For SonarQube Server, explain that the hosted MCP connection supports SonarQube Cloud only, and that SonarQube Server requires the SonarQube CLI, so it can only be set up from an agent running on a machine where the CLI can be installed. Keep the explanation brief, then end this flow.

## Configure the agent

Read the current cloud product's reference and guide the user through its connection settings using the selected URL.

| Agent | Reference |
| --- | --- |
| Claude (claude.ai) | [claude.md](agents/claude.md) |
| ChatGPT web | [chatgpt.md](agents/chatgpt.md) |
| Cursor Cloud Agents | [cursor.md](agents/cursor.md) |
| Devin web app | [devin.md](agents/devin.md) |

For an unlisted product, research its cloud MCP setup and explain the steps directly to the user. If you cannot find product-specific instructions, ask the user to add a remote MCP server named `sonarqube` with the selected URL and authenticate through OAuth.

Name the connection `sonarqube`. Reuse an existing connection, preserving its tool permissions and unrelated settings. When you configure the connection, use OAuth sign-in and do not add an `Authorization` header; this is for you, not a message for the user.

If policy blocks setup, ask the user to have their administrator allow the connection.

## Verify

Have the user complete sign-in, then call `list_organizations` through the configured SonarQube connection to verify access. If the tool is unavailable, check the connection status and tool permissions. Ask the user to enable the connection or start a new session only when their agent requires it. Report whether access was verified, remains unverified, or returned an error.
