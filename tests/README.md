# Data-skill instruction checks

Run with Python 3.9 or later from the repository root:

```sh
python3 -m unittest discover -s tests -v
```

These dependency-free checks inspect each skill's Markdown directly. The fixtures contain
24 backend cases: all eight skills with MCP only, CLI only and neither backend. Four more
cases cover unsupported quality-gate branch or PR context, with and without a CLI fallback.

Fixture `expected` fields describe requests and reports for manual review. The tests check
the declared instruction text. They do not execute expected calls, an agent, a CLI data
workflow or a live MCP service. For triage, the checks verify fetch delegation in the triage
skill. The delegated operation runs through `sonar-dependency-risks`.

Link checks verify that each skill's file links resolve inside its own folder. Backend and
setup instructions stay inline in `SKILL.md`, so loading that file does not require a root
reference. Marketplace validators and live workflows require separate validation.
