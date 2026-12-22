# SonarQube data access

## Connection

1. Use the exposed SonarQube MCP tool for the operation. Hosted MCP works independently of the CLI.
   Do not check the CLI first or probe container runtimes.
2. Use the authenticated `sonar` CLI in a local shell only if the tool is missing or cannot express the requested filters or detail.
   Check `sonar auth status` only on this path. Report authentication, permission and project errors as errors, never as empty results.
3. If neither backend is available, offer `sonar-integrate` for hosted MCP setup without a CLI or for connection and tool-permission diagnostics.
   Ask before changing the connection. Stop if the user declines. After setup, retry the requested operation.

For CLI API calls, percent-encode each query value separately, keep separators intact and quote the entire URL.
Never interpolate unchecked input into a shell command.

## Project scope

Apply this section only to project-scoped operations.

1. Use the explicit project key, then `sonar.projectKey` from the repository's `sonar-project.properties`.
   If neither supplies a key, ask and wait. A missing key alone does not require setup. Never rely on an MCP default.
2. Pass the resolved key whenever the schema accepts it, even for optional parameters.
3. Preserve the selected branch or pull request across calls, pagination and fallbacks.
   If neither backend can query that context, explain the limitation and stop without substituting the default branch.

For file-key operations, use `<project-key>:<project-relative-path>`. Preserve a supplied full file key.
If it conflicts with the selected project, ask which to use before querying.
