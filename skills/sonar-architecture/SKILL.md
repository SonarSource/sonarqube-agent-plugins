---
name: sonar-architecture
description: "Read SonarQube architecture, directives and findings, or apply explicit intended-model and directive edits. Uses SonarQube MCP or the CLI on supported SonarQube Cloud and Server deployments."
allowed-tools: Bash(sonar:*)
---

# SonarQube architecture

Use this skill to read analyzed architecture or apply explicit intended-model and directive edits.
Architecture diagnosis, model design, refactoring advice and code navigation are outside its scope.

## Choose a workflow

Read the reference for each requested operation.

- [Current architecture](references/current.md) for static dependencies, graph slices and component pairs.
- [Intended architecture](references/intended.md) for reading groups and constraints or editing the model.
- [Project directives](references/directives.md) for reading directives or applying explicit changes.
- [Findings and summaries](references/findings.md) for deviations, flaws, smells, counts and coverage.

For changes, preview only the requested edits and show the proposed changes and warnings.
Apply only after the user confirms the preview.

## Choose a supported interface

Use the project named by the user or let the selected interface use its configured default. Ask
for the project key if neither identifies a project. Use the connected organization for SonarQube
Cloud. Architecture requires a SonarQube Cloud Team or Enterprise plan. On private projects, intended and
directive reads need Browse and See Source Code permissions. Missing permissions can yield empty
lists. Confirm access before interpreting an empty result. Writes require the Administer Architecture permission.

1. **MCP available:** Inspect the SonarQube tool definitions in this session. Use `architecture_get`
   for reads and `architecture_set` for previews and writes when the requested target and parameters
   are advertised. SonarQube Server needs a compatible MCP build and SonarQube Server 2026.6 or
   later, Developer edition or higher. Individual operations depend on the connected build and
   whether writes are enabled. In read-only mode the write tool is hidden. OAuth connections need
   both read and write scopes for previews and writes. On a self-managed MCP server, set
   `SONARQUBE_TOOLSETS=architecture` or add `architecture` to the existing list. See the
   [MCP architecture prerequisites](https://github.com/SonarSource/sonarqube-mcp-server/blob/master/docs/architecture.md).
2. **Local agent with a shell, CLI needed:** Architecture CLI commands work on SonarQube Cloud and,
   with a compatible CLI build, SonarQube Server 2026.6 or later. On Server, intended and directive
   operations also need the public project lookup API (`/api/v2/components/projects`). Run
   `sonar --version` to check availability. If missing, offer to run the plugin's `sonar-integrate`
   skill. Its local flow installs the CLI with the user's confirmation and sets up authentication.
   If the CLI is installed but signed out, use `sonar-login`. Resume after verifying the CLI is
   available and connected to the expected deployment and, for Cloud, the expected organization.
3. **Cloud agent or no local shell:** Use hosted MCP if it exposes the requested operation.
   If the SonarQube connection is missing, offer the [hosted setup](../sonar-integrate/references/cloud.md)
   from `sonar-integrate` and check the tools again after sign-in. If the connection already exists,
   check whether the agent can enable an exposed tool. The hosted connection may expose only some
   architecture operations. If the requested operation is unavailable, explain what is missing. Offer a
   compatible local CLI or MCP connection for the same project.

For CLI work, start with `sonar architecture --help`, then read `--help` for the exact subcommand.
The installed help and MCP schemas define the valid flags and parameters. If a CLI subcommand is
unknown, suggest `sonar update` for script installs or the appropriate package-manager upgrade
through `sonar-install-cli`, then check help again. If neither interface supports the operation,
report the limitation. Use the supported public interface. Surface authentication, permission,
version-gate and API validation errors from the selected interface.
