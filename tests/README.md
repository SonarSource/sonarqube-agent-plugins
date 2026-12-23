# Data-skill instruction regression checks

Run with Python 3.9 or later from the repository root:

```sh
python3 -m unittest discover -s tests -v
```

These dependency-free checks inspect Markdown instructions and explicit fixtures. They do not
execute an agent, a CLI data workflow or a live MCP service. Fixture `expected` fields describe
reviewable expected requests and reports, not observed tool calls. Each fixture declares the
instruction evidence checked by the suite. The baseline contains all eight skills with MCP only,
CLI only and neither backend, plus four unsupported gate-context cases. Fixture expectations
are explicit and reproducible in this repository.

Additional cases cover historical gate/measure boundaries, projectId with branch or PR,
analysisId-only lookup, offender breakdowns, component inventories containing files without issues,
unavailable inventories, directory scope, new-code scope and triage source identity. The suite
checks raw triage delegation and preservation of local CLI scanning instructions.

## Packaging limitation

All eight skills link to `references/data-skills.md` at the repository root. The repository link
and anchor checks can pass while a marketplace package fails. A skill installed without that root
reference has broken links. The existing `.gitar/review/squad-specific.md` guidance flags references
outside a skill's directory and identifies marketplace linters such as `vally lint` that reject them.
The tests expose this boundary; they do not waive the guidance or certify marketplace compatibility.
The shared policy and the skills must remain available together for these instructions to work.

`npm pack --dry-run --json` can check whether the root reference is included in the npm package.
That check does not validate skill-only copies or any other marketplace format. Run the applicable
marketplace validator when available and report its result separately from these static tests.
