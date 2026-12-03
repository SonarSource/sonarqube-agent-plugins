---
name: sonar-architecture
description: "Read SonarQube architecture, directives and findings, or apply explicit intended-model and directive edits. Uses SonarQube MCP or the CLI on supported SonarQube Cloud and Server deployments."
allowed-tools: Read, Write, Edit, Bash(sonar:*), mcp__sonarqube__architecture_get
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

## Choose CLI or MCP

Use the requested project or the configured default. Ask for the key if neither identifies it.
For SonarQube Cloud, use the connected organization. Architecture requires Cloud Team or
Enterprise, or SonarQube Server 2026.6+ with a compatible client. MCP on Server requires
Developer edition or higher.

- **MCP first.** Use `architecture_get` or `architecture_set` if the tool advertises the requested
  operation and parameters. If a hosted connection is missing, offer the
  [hosted setup](../sonar-integrate/references/cloud.md) and recheck the tools after setup. See the
  [MCP architecture prerequisites](https://github.com/SonarSource/sonarqube-mcp-server/blob/master/docs/architecture.md) for self-managed connections.
- **CLI fallback.** With a local shell, check `sonar architecture --help` and the relevant
  subcommand help. Use [sonar-install-cli](../sonar-install-cli/SKILL.md) for a missing or outdated
  CLI and [sonar-login](../sonar-login/SKILL.md) if signed out. Verify the connection before resuming.

Writes require Administer Architecture. Private-project intended and directive reads require Browse
and See Source Code. Missing access can yield empty results. Report errors from the selected
interface or explain when neither public interface supports the operation.
