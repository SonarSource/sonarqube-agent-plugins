---
name: sonar-onboard
description: "Connects the current repository to SonarQube through `sonar init`: logs in, selects the organization, links the repository's existing SonarQube project or creates one bound to the repository (one project per folder for a monorepo), and reports the result. Use when the user asks to set up SonarQube for this repository, onboard or connect it to SonarQube, or add the remaining folders of a partly onboarded monorepo. Use it for requests to find security vulnerabilities or check this repo's code quality only while the repository is not linked to a SonarQube project yet (no `.sonar-config.json`); for a linked repository, use sonar-analyze, sonar-list-issues or sonar-quality-gate instead. To wire the agent itself (hooks, MCP Server), use sonar-integrate."
argument-hint: "[folder[=key]...]"
allowed-tools: Read, Glob, Bash(sonar:*), Bash(which:*), Bash(Get-Command:*), Bash(curl:*), Bash(irm:*), Bash(iex:*), Bash(brew:*), Bash(mise:*), Bash(find:*)
---

# SonarQube — Onboard a repository

Guide the user through **`sonar init`**, which logs in, selects the organization, links an existing SonarQube project or creates one bound to the repository, and saves the mapping in `.sonar-config.json`. `sonar init` owns the onboarding logic, project creation included: run it, relay what it reports, and pass the user's decisions to it as folder arguments and flags. Never recreate its steps with other commands (`sonar import`, `sonar link`, `sonar api`), and never ask the user to run them.

`sonar init` keeps everything it completed. Running it again resumes from what is already in place, so a rerun is always how an interrupted or failed onboarding continues.

Interaction rule: for every finite decision, always present predefined selector options (single-choice or multi-choice as appropriate) instead of asking for free-form text. If the user gives an invalid answer, re-show the same selector.

## Usage

```
sonar-onboard                              # onboard the current directory
sonar-onboard services/api                 # onboard another folder of the repository
sonar-onboard services/api services/web    # one project per folder (monorepo)
sonar-onboard services/api=my_api          # use an existing project for a folder
```

## Prerequisites

1. Run `sonar --version` (macOS/Linux) or `sonar.exe --version` (Windows) yourself. If `sonar` is not found, invoke the sonar-install-cli skill, then come back here. If it reports **not installed**, stop.
2. If `sonar init` rejects an option or a folder argument (`unknown option`, `too many arguments`), the CLI is too old for this skill; it stops before doing anything. Invoke the sonar-install-cli skill to update it; if it reports **not updated** or **not installed**, stop and show the manual upgrade command instead of rerunning. Otherwise rerun the same command.

## Guardrails

- Always pass `--non-interactive`: a prompt would wait for input you cannot type. When `sonar init` needs an answer, it stops and names what would answer it. Without `--link` or `--bind`, a non-interactive run does not stop: for each folder, it links the project it finds, or else creates a project bound to the repository. So every run that applies changes carries the flag the user confirmed.
- Run every `sonar init` command from the repository root, and name folders relative to it, **before** any flag: `sonar init services/api services/web --link --non-interactive`. `--link` takes the word after it as a project key. No folder means the repository root. 
- Only two flags choose how to onboard: **`--link`** uses existing projects only, and **`--bind`** links the project that exists, or else creates one bound to the repository, on SonarQube Cloud or SonarQube Server. `sonar init` creates a project only bound to the repository and under a key it generates; never pass or suggest any other way to create one.
- `<folder>=<key>` names an existing project: `sonar init` never creates a project under that key, and fails the folder with `Project <key> not found.` if it does not exist. Use it only for a key the user gave, `sonar init` printed, or a project file names (Step 4); never invent, derive or guess a key.
- Never create or link a project without the user confirming a `--dry-run` preview of that exact command.
- Never run `sonar auth login`, organization creation or a browser authorization yourself, and never ask the user to paste a token into the chat.
- Never pass `--bind` for a repository that is bound to several SonarQube projects (`This repo has <n> SonarQube projects`) unless the user wants one more project: `--bind` then creates another one.
- Never delete or rewrite `.sonar-config.json`, projects or credentials to start over.
- Do not commit or push `.sonar-config.json`, commit, push or edit the CI pipeline file `sonar init` writes, or create the `SONAR_TOKEN` token, secret or variable it asks for, unless the user asks you to: they are the user's to review and add.
- Never run `sonar integrate` or the sonar-integrate skill unless the user accepts it in Step 7. Every exit of this skill ends in Step 7, whether onboarding completed, was cancelled or failed, except when the `sonar` CLI is not installed or the user is not logged in.
- Never treat the repository as a monorepo on your own: only when the user named several folders, said it holds several projects, or chose it when this skill offered it (Step 1).

Validate every value before interpolating it into a command. If a value fails, stop and tell the user what was rejected instead of running the command.

| Value                                     | Allowed pattern                                                                                                                                                                                       |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| folder argument                           | relative path from the repository root matching `^[a-zA-Z0-9_.][a-zA-Z0-9_\-./]*$`, without `..`. For a folder whose path does not match (spaces, non-ASCII characters), ask the user to run `sonar init <folder>` in their own terminal |
| project key (`<folder>=<key>`)            | `^[a-zA-Z0-9_\-\.:]+$`, with at least one non-digit. Validate the folder and the key apart, then join them with `=`                                                                                    |
| organization key (`sonar auth org`)       | `^[a-zA-Z0-9_.\-]+$`                                                                                                                                                                                  |
| DevOps platform setting (`--dop-setting`) | a key copied exactly from the `Available keys:` list `sonar init` printed; pass it single-quoted, and reject one containing a quote or a line break                                                     |

## Instructions

Read every `sonar init` run by its exit code and its last line, which states the outcome: `Setup complete. …`, `Already set up. Nothing changed.`, `Setup incomplete. <x> of <n> folders set up.`, `Setup stopped. …`, or `Dry run complete. Nothing was changed.` for a preview. A run with failed folders still exits with 0: only its last line says it is incomplete. A non-zero exit is an error, followed by its hint.

### Step 1 — Inspect the current state

1. Detect the build roots: follow [references/detect-monorepo-projects.md](references/detect-monorepo-projects.md) on the repository root. It only reads files. Skip it only when the user named exactly one folder. A folder counts as mapped when `.sonar-config.json` at the repository root maps it; without that file, nothing is mapped.

   The **monorepo candidates** are the detected build roots other than the repository root itself. When there are fewer than two, expand each workspace root into the members detection returned for it, keeping any standalone non-root build roots. The repository root is never a candidate: its project would contain the projects of the other folders, and a monorepo must not have nested projects. Onboarding the root is the single-project path. Then:
   - **The user named several folders:** keep them for Step 4 → Monorepo.
   - **The user named exactly one folder other than the repository root:** continue with Step 1.2 for that folder.
   - **`.sonar-config.json` maps one or more folders but not the repository root:** the repository is onboarded as a monorepo, whatever the number of candidates, so never onboard the repository root, which would nest those projects in its own. If some candidates are not mapped, list the mapped folders and the unmapped candidates (path, build system, name), and ask with a selector: **Onboard the remaining folders** (Recommended) / **Leave the setup as it is**. Onboarding them takes Step 4 → Monorepo, with only the unmapped candidates; the mapped folders are left as they are. Otherwise, or when the user leaves the setup as it is, report the mapped folders as already set up and go to Step 7.
   - **`.sonar-config.json` maps the repository root, and some candidates are not mapped:** list them the same way, say that the root's project may already analyze their files, and ask the same selector. Leaving the setup as it is continues with Step 1.2. When every candidate is mapped, continue with Step 1.2, without mentioning the detection.
   - **The user asked for a monorepo without naming folders:** keep the candidates for Step 4 → Monorepo. If there are fewer than two, say so and show what was checked for. Then offer a selector: **Onboard as a single project** / **Name the folders myself**.
   - **The user did not ask, nothing is mapped yet, and there are two or more candidates:** list them (path, build system, name) and ask with a selector: **Onboard as a monorepo, one project per folder** / **Onboard as a single project**, in that order, without marking either as recommended. A monorepo choice keeps the candidates for Step 4 → Monorepo.
   - **Otherwise:** continue as a single project, without mentioning the detection.
2. Run `sonar auth status` yourself. Note the connected server and organization. If not authenticated, go to Step 2.
3. For a monorepo, go to Step 4 → Monorepo, which previews its own command. For a single project, run `sonar init --non-interactive --dry-run` yourself, with the folder first when it is not the repository root, as `<folder>=<key>` when the user supplied a key or Step 4 finds one in a file (use `.` for the repository root). A dry run writes nothing. Act on what it reports:
   - **Already set up** (`is already linked to the SonarQube project`, then `Already set up. Nothing changed.`): Step 6, using the mapped project. If it warns instead that `SonarQube projects of this repo have no folder here` (or `1 SonarQube project of this repo has`), the repository has projects without a folder: offer **Choose their folders** / **Leave the setup as it is**; the first goes to Step 4 → Monorepo, and the second continues to Step 6 using the mapped project.
   - **A plan** (`Would link this directory to the existing project '<key>' ...` or `Would create a project bound to the repository '<slug>' ...`): Step 4, offering that plan.
   - **Several projects may fit** (`This repo may have several projects. Name the folders: ...`, printed with the plan): if the user was not asked about a monorepo in Step 1.1, ask now with a selector: **Onboard several projects, one per folder** / **Onboard as a single project**, in that order, without marking either as recommended, listing the candidates (with none, the first option has the user name the folders). The first option goes to Step 4 → Monorepo; the second continues with the plan.
   - **Projects without a folder** (`This repo has <n> SonarQube projects ... Name the folder of each`, followed by their keys): Step 4 → Monorepo, with these keys.
   - **A decision is needed** (it names the options that would answer it, such as `Run 'sonar init' again with --link <key>.`, `Name its project: sonar init <folder>=<project key>.`, or `pass --dop-setting <key>`): Step 4.
   - **A browser authorization is needed first** (SonarQube Cloud: `Organization '<org>' is not linked to your DevOps platform, which binding the repository needs.`; SonarQube Server: `No personal access token is connected ...` or a token that was rejected): Step 4, offering `--bind`; Step 5.4 then handles the authorization.
   - **`Project <key> not found.`** for a key that Step 4 found in a file: the file names no project. Say so, then rerun this dry run without the key. If the user supplied that key, tell them it was not found and go to Step 4 instead of dropping it.
   - **Not signed in**, or `The active SonarQube token is invalid or expired.`: Step 2.
   - **Anything else:** relay the message and its hint as printed. When the hint names `sonar auth org`, offer the organization it names, or the result of `sonar list orgs`, as a selector; on confirmation run `sonar auth org <key>` yourself, then repeat this step. Leave any other fix, such as relinking `.sonar-config.json` with the `sonar link` command it prints, to the user.

### Step 2 — Login

Invoke the sonar-login skill. It selects the connection type, builds the `sonar auth login` command for the user to run, and verifies the login. Once it reports a successful login (the connected server, plus the organization for SonarQube Cloud), repeat Step 1.3. If the user stops without logging in, tell them nothing was set up, that rerunning this skill resumes from the login, and stop: do not offer `sonar integrate`, which needs a login too.

A SonarQube Cloud login needs an organization. Go to Step 3 instead when the user says they have no SonarQube Cloud organization yet (for example, when sonar-login asks for its key), or when the login fails with `You are not a member of any organization.` A login that fails with `You are not a member of organization '<org>'.` names a wrong key: let sonar-login ask for another one.

### Step 3 — No organization

An interactive `sonar init` signs the user in and offers to create a first organization on the Free plan. Ask the user to run `sonar init` in their own terminal and to stop once the organization exists (they may continue there instead; Step 1 picks up whatever they completed). Never create the organization yourself. When they confirm, repeat Step 1. If `sonar init` reported that organization creation is not available, relay its hint (an administrator must add them to an organization), then go to Step 7. If the user declines to create one, relay the `Create or join an organization, then run 'sonar init' again: <url>` step it printed, then go to Step 7; the same applies if they decline to run `sonar init` at all.

### Step 4 — Agree on the project

**Known keys.** Name a folder's project with `<folder>=<key>` when a file in the repository gives its key: a `sonar.projectKey` in the folder's `sonar-project.properties`, `pom.xml` or `build.gradle[.kts]`, or, for the repository root only, in `.sonarlint/connectedMode.json` (`projectKey`) or the CI pipeline. Skip it when the files name different keys for the folder, when the value is an unexpanded variable or fails project-key validation, or when `.sonar-config.json` already maps the folder. Without a known key, name the folder alone: `sonar init` finds its project or creates one.

Present only the options the Step 1.3 dry run leaves open, as a single-choice selector, in the user's terms:

- **Link the existing project** (`--link`) **(Recommended)** and **Link a different existing project** (`<folder>=<key> --link`) — when the dry run would link a project (`Would link ...`): the one found for the repository, or the one a known key names. Always pass `--link` (after `<folder>=<key>` when a key is named).
- **Create a project bound to this repo** (`--bind`) **(Recommended)** and **Link an existing project** (`<folder>=<key> --link`) — when the dry run would create a project, or needs a browser authorization first. List `--bind` first. For the key, ask the user, or invoke the sonar-list-projects skill.
- **Link an existing project** (`<folder>=<key> --link`) and **Cancel** — when `sonar init` names only that way forward. Binding is not possible then: no git remote, a remote `sonar init` cannot bind (`--bind is unavailable: ...`), a SonarQube Cloud user who cannot create projects in the organization (`Continuing with existing projects only.`), or no DevOps platform integration on SonarQube Server. For the key, ask the user, or invoke the sonar-list-projects skill. If the user cancels or has no project to link, tell them `sonar init` cannot create one for this folder, then go to Step 7.

`sonar init` generates the key of every project it creates. If the user wants another key, tell them it cannot create a project under a key they choose: only an existing project can be linked with `<folder>=<key>`.

#### SonarQube Server

On SonarQube Server, `--bind` creates the project through a DevOps platform integration that an administrator configured. Act on what `sonar init` reports for it:

- `Several DevOps platform settings are configured: pass --dop-setting <key> to choose one.` — offer the `Available keys` it printed as a single-choice selector, validate the chosen key, pass `--dop-setting <key>` on every later run, dry runs included, and rerun the dry run with it. Never pass `--dop-setting` on SonarQube Cloud, which rejects it.
- `No DevOps platform integration is configured on this SonarQube Server.`, an unsupported SonarQube Server version, or a missing `Create Projects` permission — relay the message and its hint: only an administrator can fix them. Offer **Link an existing project** instead, or go to Step 7.
- A DevOps platform personal access token that is not connected yet — see Step 5.4.

#### Monorepo

Only for a monorepo the user asked for or chose in Step 1 (see Guardrails). Several folders mean one project per folder:

1. Start from the folders the user named, or else the candidates kept in Step 1.1, leaving out those already mapped in `.sonar-config.json`. If detection was skipped, run it now as described there. Never include the repository root, which would nest the other projects in its own. If any user-named folder was excluded for being `.` or already mapped, say why; if every folder the user named was excluded, report that nothing needs onboarding and go to Step 7.
2. Unless the user named the folders, show the candidates as a multi-choice selector, with all preselected, labelled by path, build system and name. The user can also name other folders, for example for a build system the detection does not scan. If there are no unmapped candidates, ask the user to name the folders instead, or to stop. If no folders are selected or named, say nothing was changed and go to Step 7.
3. Name each folder as `<folder>=<key>` when the user supplied a key or it has a known key (see above), else alone. Validate every folder and key. Then run `sonar init <folders> --non-interactive --dry-run` yourself, without a flag. If this dry run stops with an auth, organization, `--dop-setting`, or browser-authorization error, handle it as in Step 1.3, SonarQube Server, or Step 5.4 before continuing. Otherwise it prints `Generated project key for <folder>: <key>` for each folder named without a key, then a `Monorepo onboarding preview:` with `Would create project '<key>' for <folder>, bound to the repository`, `Would link <folder> to the existing project '<key>'` and a `Would fail (<n>):` section. A folder that fails with `Project <key> not found.` follows the **Key not found** rule below.
4. Only if some folders would be created, ask how to provision them, as a single-choice selector:
   - **Create projects bound to this repo** (`--bind`) **(Recommended)** — all new folders are created as projects bound to the repository, in one go.
   - **Only map existing projects** (`--link`) — never creates a project; folders without one fail and stay out.

   When no folder would be created, do not ask: if every folder is under `Would fail`, show the failure reasons and offer to map keys or cancel (go to Step 7); otherwise use `--link`.
5. Pass the folders and the chosen flag. Always pass the flag. Folders already mapped in `.sonar-config.json` are left as they are.

**Key not found.** Whenever a preview or a run fails a folder with `Project <key> not found.`, never try another key on your own. If the key came from a file, the file names no project: say so, drop the key, and preview again; the folder is then handled like any folder named without a key (created with `--bind`, or failing under `--link` with `No project found`). If the user supplied the key, tell them it was not found and offer **Map it to another existing project** (`<folder>=<key>`) / **Let `sonar init` create its project** (drop the key; only when creating is possible) / **Leave this folder out**.

**Projects without a folder.** When Step 1.3 listed SonarQube projects of this repository that have no folder, preview the folders with `--link` instead of no flag, so that no project is created: `sonar init` maps each folder to the existing project it generated a key for, if any. For each folder under `Would fail`, offer the listed keys that are still free, plus **Leave this folder out**, as a selector, then preview again with the chosen `<folder>=<key>`. If every folder is left out, say nothing was changed and go to Step 7.

### Step 5 — Preview, confirm, then apply

1. Run the chosen command, with its flag, plus `--non-interactive --dry-run` yourself, and show the user its `Would ...` lines: the project key and name, the organization, and for a monorepo every folder of the preview, those under `Would fail` with their reason. If the preview stops because a browser authorization is needed, or a folder would fail for that reason, follow item 4 before asking for confirmation.
   On SonarQube Server, a single project at the root of the repository also gets a CI pipeline: show its `Would create ...` or `Would add a SonarQube analysis job to ...` line, and say that applying writes that file into the working tree, uncommitted. Only GitHub Actions and GitLab CI pipelines are generated. A `No CI pipeline was generated: <reason>` line means none will be written (for example, the project is already analyzed); relay it as printed.
2. Ask for confirmation with a selector: **Apply** / **Change the plan** / **Cancel**. On a change, go back to Step 4; on cancel, say nothing was created and go to Step 7.
3. Run the same command without `--dry-run` yourself.
4. **Browser authorization.** If a preview or a run stops, or fails folders, because the organization is not linked to its DevOps platform (SonarQube Cloud: `Link it in the browser at <url>`), or because the DevOps platform personal access token is not connected, was rejected or timed out (SonarQube Server: `Connect it at <url>` or `Reconnect it at <url>`), give the user the link it printed, wait until they confirm they authorized it, then rerun the same command: the preview again if a preview stopped. If they decline the authorization, do not rerun it: offer a selector of **Link an existing project** (`<folder>=<key>`; back to Step 4, then Step 5 again) / **Cancel** (go to Step 7).
5. For a monorepo, act on each folder listed under `Failed` in the `Monorepo onboarding summary:`, then preview and confirm the adjusted folders from Step 5.1 before applying (folders already set up are reported as `Already configured`). If no folders remain to retry, go straight to Step 6:
   - `Project <key> not found.` — follow the **Key not found** rule in Step 4 → Monorepo.
   - `No project found. Name its project: ...` or `No project was linked or created: ...` — the folder has no project. Offer **Map it to an existing project** (ask or invoke the sonar-list-projects skill, validate the key, then `<folder>=<key>`) / **Leave this folder out**, plus **Create a project bound to this repo** (`--bind`) when the reason ends with `or use --bind`.
   - `--bind is unavailable: ...`, `Repository '<slug>' cannot be bound ...`, or `Project '<key>' belongs to another organization ...` — relay the reason, then offer **Map it to an existing project** / **Leave this folder out** / **Cancel** (go to Step 7).
   - A folder under `Skipped` that is `already mapped to '<key>'`: relay the warning, which names the `sonar link` command that would remap it. Leave remapping to the user.

### Step 6 — Report the result

`sonar init` reports no issue counts, only the project's quality gate. Keep these states apart and say which one applies:

- **Setup** — from the last line: `Setup complete. …` or `Already set up. Nothing changed.` means `.sonar-config.json` maps the folder to a project, with or without analysis results; `Setup incomplete. …` means only some folders are set up.
- **Analysis** — from the line under `Analysis`, relayed in the user's terms:
  - `Automatic analysis started on SonarQube Cloud`: the first results come in a few minutes.
  - `This project should be analyzed in CI. ...`, `Monorepo projects are analyzed in CI.`, `CI analysis is configured in <file>. ...`, `No analysis yet. Results come from CI.` or `Ask your SonarQube admin to add SonarQube analysis to your CI.`: nothing analyzes the project until a CI pipeline does. Never call it pending, even when `sonar init` printed `No analysis results yet: the first analysis of the new project is pending.`
  - `Push a commit or open a pull request to start a new analysis.`: the project already existed; its results are those of its last analysis.
- **Quality gate** — `Quality gate: passed.` or `Quality gate: failed.`, followed by the `sonar quality-gate status` command to inspect it. `Could not fetch the analysis results.` means unknown. No quality gate line for a linked project means it has never been analyzed.

Missing results are not zero findings: a pending, missing or unfetched analysis means unknown, never clean. A failed quality gate judges the code, not the setup: onboarding still succeeded, and the gate's failures are findings to work on. For a project that already existed (linked or already set up), the results are the last analysis on the server: say that they do not cover the user's uncommitted local changes.

Print a summary (use `⚠️` instead of `✅` when the last line starts with `Setup incomplete.`):

```
✅ <the last line of sonar init>

  Project:       <project-key> — <Project dashboard link printed by sonar init>
  Setup:         <created and bound to the repository | linked to an existing project | already set up>
  Analysis:      <automatic analysis started | CI analysis configured in <file> | analyzed in CI, not set up yet | last server analysis, not your local changes>
  Quality gate:  <passed | failed | results could not be fetched>
  Next:          <the What's next items of sonar init, except sonar integrate>
```

Omit the quality gate line when `sonar init` printed no `Quality gate:` or `Could not fetch` line. On SonarQube Server, when `sonar init` reports CI pipeline generation, add a `CI pipeline:` line: the file `sonar init` created or added a job to, or `not generated` with its reason. For a monorepo, list one line per folder from the `Monorepo onboarding summary:` instead of the project lines, with the folders that failed or were left out.

For the gate's conditions or the issue list, invoke the sonar-quality-gate or sonar-list-issues skill with the project key; to check local changes before they are analyzed on the server, the sonar-analyze skill.

### When a step fails

Relay the error and its hint as printed. Then tell the user what is already in place (logged in, organization, project, `.sonar-config.json` mapping, analysis), what remains, and the exact command that resumes — usually the same `sonar init` command after the fix the hint names. Do not retry a failing step in a loop. Then go to Step 7.

### Step 7 — Next step

Every exit of this skill ends here: setup complete, plan cancelled or declined, no organization, or a failed step. Suggest the sonar-integrate skill, which wires this agent to SonarQube: analysis hooks, secrets scanning and the SonarQube MCP Server. When setup did not complete, say that it still works without a SonarQube project or organization, and repeat the command that resumes onboarding. Ask the user (yes/no) whether to run it now. Invoke it only if they say yes; otherwise stop.

Skip this offer when the `sonar` CLI is not installed or the user is not logged in (`sonar auth status` does not report a login, e.g. after a failure that lost it), since `sonar integrate` needs both. Then stop and repeat the resume command. Skip it too when the last `sonar init` run that applied changes printed a `What's next` block that does not mention `sonar integrate`: the coding agents are already set up.
