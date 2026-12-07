# Agent plugin review focus

- Verify changed skills, hooks, and setup against supported CLI commands/arguments, MCP tool names, feature identifiers, and recorded CLI state shapes.
- Flag any file reference in a skill (Markdown link, `@` include or relative path) that resolves outside that skill's own directory, such as `../sonar-integrate/references/cloud.md`. Marketplace linters (for example `vally lint` in awesome-copilot) reject these. Refer to another skill by name instead, for example "the plugin's `sonar-integrate` skill".
