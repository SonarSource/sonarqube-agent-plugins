# Agent plugin review focus

- Verify changed skills, hooks, and setup against supported CLI commands/arguments, MCP tool names, feature identifiers, and recorded CLI state shapes.
- Flag any file reference in a skill (Markdown link, `@` include or relative path) that resolves outside that skill's own directory, such as `../sonar-integrate/references/cloud.md`. Marketplace linters (for example `vally lint` in awesome-copilot) reject these. Refer to another skill by name instead, for example "the plugin's `sonar-integrate` skill".
- Flag a missing test only for a new feature with a concrete risk of serious user impact. Verify that existing tests miss the scenario and state the trigger and expected outcome. Stay silent if coverage is uncertain or another finding already covers the risk.
