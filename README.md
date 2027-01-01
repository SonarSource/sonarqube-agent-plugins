# SonarQube agent integrations

**Made by [Sonar](https://www.sonarsource.com/)**

SonarQube is the AI code quality and security verification platform used by millions of developers to catch bugs, vulnerabilities, and leaked secrets. This plugin enforces those standards in the agent coding loop: 7,500+ distinct issue types, secrets scanning, agentic analysis, and quality gates across 40+ languages.

SonarQube combines deterministic checks with AI-assisted workflows so quality rules apply consistently to code from both developers and agents. Where your stack supports it, analysis and secrets scanning can run inside the agent loop instead of only in CI.

## What do the plugins include

The Plugin helps agents connect to [SonarQube CLI](https://cli.sonarqube.com/) and [SonarQube MCP Server](https://docs.sonarsource.com/sonarqube-mcp-server) for issue detection, checking project metrics such as test coverage and duplications, fetch dependency risks, etc. Claude Code, Copilot CLI, Codex, Antigravity, Devin, Pi, and OpenCode (through SonarQube CLI) install agent hooks for secrets scanning and, when entitled, Vortex analysis.

How to use: Run `/sonarqube:sonar-integrate` after installation for guided setup: CLI integration and hooks locally, or a hosted MCP connection in cloud environments. From there, use slash commands like `/sonarqube:sonar-quality-gate` to check quality gates or interact naturally with prompts like "analyze my code for issues," "show open SonarQube findings," or "check my coverage." With Vortex analysis enabled, verification happens automatically after each edit with no manual invocation required.

## Prerequisites

- A SonarQube account (**SonarQube Cloud**, **Server**, or **Community Build**). Some features (for example Vortex analysis) depend on your SonarQube Cloud organization settings.
- **[SonarQube CLI](https://cli.sonarqube.com/)** (`sonar`) on your machine for local analysis and full integration.

For CLI integration, authenticate once with **`sonar auth login`** (browser flow; credentials stay in your OS keychain). The CLI-managed MCP server uses that login.

Check auth anytime:

```bash
sonar auth status
```

---

## How plugins connect to SonarQube

**SonarQube CLI** can wire everything for you:

```bash
sonar integrate claude        # Claude Code: MCP, hooks, secrets scanning, etc.
sonar integrate copilot       # GitHub Copilot CLI: MCP, hooks, secrets scanning, etc.
sonar integrate codex         # Codex: MCP, hooks, secrets scanning, Vortex analysis hook
sonar integrate antigravity   # Antigravity: hooks, instructions, CAG, MCP (after plugin install)
sonar integrate grok-build    # Grok Build (Cursor): MCP, secret-scanning hooks, Vortex analysis instructions
sonar integrate devin         # Devin: MCP, hooks, secrets scanning, Vortex analysis
sonar integrate pi            # Pi: MCP, hooks, secrets scanning, Vortex analysis
sonar integrate opencode      # OpenCode: MCP, hooks, secrets scanning, Vortex analysis
```

Run these **after** `sonar auth login`. Use the **`/sonarqube:sonar-integrate`** skill if you prefer a guided flow (install/update CLI, login, then integrate).

## Claude Code

Install from Anthropic's marketplace **`claude-plugins-official`**:

```shell
/plugin install sonarqube@claude-plugins-official
```

```shell
claude plugin install sonarqube@claude-plugins-official
```

### One-time setup

- **Node.js** — for the SessionStart hook (`scripts/setup.js`).
- Install **SonarQube CLI** if needed, then **`/sonarqube:sonar-integrate`** or **`sonar auth login`** + **`sonar integrate claude`**.

`sonar auth login` by scenario:

| Scenario             | Command                                                 |
|----------------------|---------------------------------------------------------|
| SonarQube Cloud (EU) | `sonar auth login -o <org-key>`                         |
| SonarQube Cloud (US) | `sonar auth login -o <org-key> -s https://sonarqube.us` |
| SonarQube Cloud (AU) | `sonar auth login -o <org-key> -s https://sonarqube.au` |
| SonarQube Server     | `sonar auth login -s <server-url>`                      |

Optional: add **`sonar-project.properties`** in the project root with `sonar.projectKey`, sources, etc.

---

## GitHub Copilot CLI

Plugin bundle: **`.github/plugin/`**.

1. Install **sonarqube** from the pre-packaged `awesome-copilot` plugins catalog:

   ```shell
   /plugin install sonarqube@awesome-copilot
   ```

2. Run **`sonar integrate copilot`**, or invoke the `/sonarqube:sonar-integrate` skill.

Same workflows as **[Usage](#usage)** once MCP is connected.

---

## Grok Build (Cursor)

Plugin bundle: **`.cursor-plugin/`**.

1. Install the **SonarQube** plugin from the [Grok Build (Cursor) marketplace](https://cursor.com/marketplace/sonarsource):

```
/add-plugin sonarqube
```

2. Run **`sonar integrate grok-build`**, or invoke the `/sonarqube:sonar-integrate` skill.

---

## Antigravity

Repo-root plugin: **`plugin.json`**, **`rules/sonarqube.md`**, and shared **`skills/`**. Run **`sonar integrate antigravity`** to configure MCP, hooks, and managed instructions.

### Recommended flow (full integration)

```bash
# 1. Plugin bundle: skills and rules
agy plugin install https://github.com/SonarSource/sonarqube-agent-plugins

# 2. Auth + hooks / instructions / CAG / MCP
sonar auth login
sonar integrate antigravity
```

Or use **`/sonarqube:sonar-integrate`** inside Antigravity for a guided flow. Restart the agent session if MCP tools do not appear.

### Install options

| Option            | Command / path                                | What you get                                            |
|-------------------|-----------------------------------------------|---------------------------------------------------------|
| **CLI global**    | `agy plugin install <git-url\|path\|archive>` | Plugin copied to `~/.gemini/config/plugins/sonarqube/`  |
| **IDE workspace** | `<project>/.agents/plugins/sonarqube/`        | Plugin for that workspace only                          |
| **Monorepo dev**  | Open `sonarqube-agent-plugins` as workspace   | Auto-discovery from repo root — no `agy plugin install` |

Installing the **whole repo** is acceptable — other agents' dot-folders are inert in Antigravity.

Same workflows as **[Usage](#usage)** once MCP is connected.

---

## Factory Droid

**`.factory-plugin/`** with the reviewer in **`droids/`**. No hooks: secrets scanning and Vortex analysis hooks are not available in Droid.

1. Install the plugin from the SonarSource marketplace:

```shell
droid plugin marketplace add SonarSource/sonarqube-agent-plugins
droid plugin install sonarqube@sonarqube-agent-plugins
```

   Droid names the marketplace after the repository, not after the `name` in `marketplace.json`, so the plugin is `sonarqube@sonarqube-agent-plugins`.

2. Invoke the `/sonarqube:sonar-integrate` skill to set up the connection.

<!-- Maintainers: droids/sonarqube-reviewer.md is the Droid version of agents/sonarqube-reviewer.agent.md. With its own manifest, Droid no longer imports agents/, so the droid keeps Factory frontmatter (Factory tool IDs, mcpServers) and the same body. Its Execute is unrestricted because Factory cannot scope commands per droid; without it the reviewer could not run git diff or sonar. It has no edit tools. Keep the bodies identical, and bump .factory-plugin/ with the other manifests at each release. -->

---

## Devin

Plugin bundle: **`.devin-plugin/`**.

1. Install the plugin from GitHub:

```shell
devin plugins install SonarSource/sonarqube-agent-plugins
```

2. Run **`sonar auth login`**, then **`sonar integrate devin`**, or invoke the `/sonarqube:sonar-integrate` skill. Restart the Devin session afterwards so the hooks and MCP configuration are loaded.

---

## Codex CLI

Plugin bundle: **`.codex-plugin/`** — catalog **`sonar`**, plugin **`sonarqube`** (see **[`.codex-plugin/plugin.json`](.codex-plugin/plugin.json)**).

1. Add **SonarSource/sonarqube-agent-plugins** as a plugin marketplace in Codex CLI:

   ```shell
   codex plugin marketplace add SonarSource/sonarqube-agent-plugins
   ```
2. Install **sonarqube** plugin from that catalog:

   ```shell
   codex plugin add sonarqube@sonar
   ```

3. Run **`sonar auth login`**.

4. Run **`sonar integrate codex`**. This wires MCP in **`~/.codex/config.toml`**, secrets hooks, and—when your SonarQube Cloud org has Vortex analysis—a **PostToolUse** hook on **`apply_patch`** that runs analysis on the git change set after each edit, applying to all Codex sessions on this machine.

Same workflows as **[Usage](#usage)** once MCP is connected.

---

## Kiro

Plugin includes **MCP configuration** (**`kiro-power/mcp.json`**) that runs the **`mcp/sonarqube`** image and **relies on SonarQube CLI** for authentication—the same **`sonar auth login`** session.

**`sonar auth login`**, then enable the power per Kiro’s documentation.

---

## OpenCode

1. Install the SonarQube plugin in OpenCode V2:

   ```bash
   opencode plugin add 'github:SonarSource/sonarqube-agent-plugins#master'
   ```

2. Run **`sonar integrate opencode`**, or invoke the **`/sonar-integrate`** skill.

---

## Pi

1. Install the SonarQube plugin:

   ```bash
   pi install git:github.com/SonarSource/sonarqube-agent-plugins
   ```

2. Run **`sonar integrate pi`**, or invoke the **`/skill:sonar-integrate`** skill.

---

## Usage

Skills are the same across agents. Ask in natural language, invoke skills explicitly, or use the **SonarQube MCP** tools your client shows after MCP starts.

On **Claude Code**, **GitHub Copilot CLI**, and **Grok Build (Cursor)**, the plugin also ships a **`sonarqube-reviewer`** agent (`agents/sonarqube-reviewer.agent.md`) that composes the skills below into a single PR/diff review — quality gate, issues, dependency risks, duplication, and coverage — without editing code itself.

MCP reference: [SonarQube MCP Server docs](https://docs.sonarsource.com/sonarqube-mcp-server/).

### Skills

#### Set up

```
/sonarqube:sonar-integrate
```

#### Install or update the CLI

```
/sonarqube:sonar-install-cli
```

#### Login

```
/sonarqube:sonar-login
```

#### Onboard a repository

```
/sonarqube:sonar-onboard
/sonarqube:sonar-onboard services/api
/sonarqube:sonar-onboard services/api services/web
```

#### List projects

```
/sonarqube:sonar-list-projects
/sonarqube:sonar-list-projects my-project
```

#### List issues

```
/sonarqube:sonar-list-issues
/sonarqube:sonar-list-issues my-project --severities CRITICAL
```

#### Fix an issue

```
/sonarqube:sonar-fix-issue java:S1481 src/main/java/MyClass.java
/sonarqube:sonar-fix-issue python:S2077 src/auth/login.py:34
```

#### Architecture

```
/sonarqube:sonar-architecture
```

Read analyzed architecture and findings, apply explicit model and directive edits, or define an
intended architecture with guidance: which components, relationships and depth to choose, and what
a proposal will raise before it is written. The skill uses
SonarQube MCP when it exposes the required operation. The CLI path works with SonarQube Cloud and,
with a compatible CLI build, SonarQube Server 2026.6 or later.

#### Quality gate / analyze / coverage / duplication / dependency risks

```
/sonarqube:sonar-quality-gate
/sonarqube:sonar-quality-gate my-project --branch main

/sonarqube:sonar-analyze
/sonarqube:sonar-analyze src/auth/login.py

/sonarqube:sonar-coverage
/sonarqube:sonar-coverage my-project --max 50
/sonarqube:sonar-coverage my-project --file src/auth/login.py

/sonarqube:sonar-duplication
/sonarqube:sonar-duplication my-project --pr 42

/sonarqube:sonar-dependency-risks
/sonarqube:sonar-dependency-risks my-project --pr 42
/sonarqube:sonar-dependency-risks Scan the dependencies in my local checkout

/sonarqube:sonar-triage-dependency-risks
/sonarqube:sonar-triage-dependency-risks my-project --branch main --fix
```

---

## Updating data skills

Edit [the connection template](scripts/connection.md) to change how data skills select MCP or the CLI.
Run `npm run skills:build` and commit the updated `SKILL.md` files so each skill works without a build at installation.
Run `npm run skills:check` to check for stale sections without writing files.

For a new skill that selects a backend directly, register its folder in [the generator](scripts/build-skills.js) and copy the two
connection markers from an existing skill. Keep task-specific instructions outside the markers.
Skills that delegate backend selection, such as `sonar-triage-dependency-risks`, need no markers.

## License

Copyright (C) 2025-2026 SonarSource Sàrl. Licensed under [SSAL-1.0](LICENSE).

## Support

- Community: https://community.sonarsource.com/
