# Scan dependencies in a local checkout

This workflow scans the dependency manifests and lockfiles in the current checkout, including local
changes. It sends dependency inputs to the connected SonarQube service for analysis. It requires a
local shell, an authenticated SonarQube CLI and an existing project with Advanced Security and SCA
enabled. On SonarQube Server, the local scan requires version 2026.4 or newer. See the [CLI SCA guide](https://docs.sonarsource.com/sonarqube-cli/analysis/sca).

1. If this is a cloud agent or there is no local shell, explain that the user needs a local coding
   agent with the checkout and SonarQube CLI. If the user also wants stored analysis results, use
   the main skill's MCP workflow for that request.
2. Run `sonar --version`. If unavailable, offer to run the plugin's `sonar-integrate` skill
   locally. Its install step asks for confirmation. Resume after checking the CLI is available.
   If the CLI is installed but signed out, use `sonar-login`.
3. Run `sonar analyze dependency-risks --help` to discover the installed flags and formats.
   If the subcommand is unknown, suggest `sonar update` for script installs or the appropriate
   package-manager upgrade through `sonar-install-cli`, then check help again.
4. Run `sonar analyze dependency-risks` from the directory of the project to scan. Use the
   installed project option for an explicit project key. If the CLI cannot identify a single project,
   use the repository's project links or ask which existing project and directory to scan.
5. Summarize the risks by severity and report scan errors or partial results. Exit code 51 reports
   unresolved risks. Read the results and any errors even when the command exits nonzero. If the
   scanner stops because a manifest contains a secret, report the affected file and the CLI's masked
   finding. Resume only after the user addresses it.
