---
name: sonar-integrate
description: "Set up SonarQube for the current agent using CLI integration locally or hosted MCP in cloud environments. Use when the user wants to connect their agent to SonarQube or configure SonarQube integration."
allowed-tools: Bash(sonar:*)
---

# Integrate SonarQube

Interaction rule: for every finite decision in this skill and its references, always show a selector with the predefined options (single-choice or multi-choice as appropriate). Never ask the user to type a free-form answer to a finite decision. If the user gives an invalid answer, show the same selector again.

Determine where you run from the session context and select the path without asking the user. Only if you cannot determine this, show a selector asking "Are you using this agent on your machine or in a web app?" with exactly two options: "On my machine" and "In a web app".

- **Local environment:** Follow [local CLI integration](references/local.md) to install or update the SonarQube CLI, authenticate, and configure the agent's MCP server and hooks.
- **Cloud environment:** Follow [hosted MCP setup](references/cloud.md) to connect to SonarQube Cloud through OAuth.

Read the selected path's reference, plus any reference it links to. Skip the other path's reference unless it is linked.
