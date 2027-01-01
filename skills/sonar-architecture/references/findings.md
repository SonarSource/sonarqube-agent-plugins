# Findings and summaries

## Findings

Read deviations, flaws and smells from the analyzed main branch with MCP `architecture_get`
and `target: findings` when advertised. The CLI equivalent is `sonar architecture findings get`.
Filter by `category`, `type` or `language` (CLI flags `--category`, `--type`, `--language`).
Report category, type, language, details and relevant files. An `assertionDeviation` identifies
the assertion by `assertionName`, with `fromNodeKey`, `toNodeKey` and the dependency count when
returned.

The same `misplacedComponent` finding is returned whether a **directive** or the **model** raised
it. Only the issue's rule key tells them apart: S8484 or S8483 for a move or rename directive not yet
applied, S7789 for model placement. While a move directive exists, it alone reports the move. Check
for a directive on the node before describing a structural finding as what the model says.

Before explaining a deviation, read the directives ([project directives](directives.md)). A move
directive relocates code before the model is evaluated, so it can turn a legitimate dependency into a
deviation, and nothing in the finding says so.

To explain what a finding means — what a tangle, an oversized component or a deviation type is,
and how directives and the model raise them — read `references/knowledge/flaws-and-tangles.md`
or `references/knowledge/deviations.md`. Explain only: do not propose remedies, which this skill does not
yet work out.

**Take every count you report from its own count-only read, one per type, never by tallying rows.**
Tallies by eye are often wrong. Report each type separately: tangles and oversized components are
flaws, weak tangles and split responsibilities are smells.

A count-only request uses a page size of 0 and needs one page. For detail use a positive page size
(both clients default to 50; take the maximum from the tool's own description, 1000 in current
versions). A detail read
therefore returns only the first page, so page through, or raise the page size where allowed,
before quoting totals or comparing findings before and after a change. Retain `pageIndex`, `pageSize` and `total` from each response. Keep the same
filters and page size, and increment the page while `pageIndex * pageSize < total`. Use the
last-page hint if the requested page is beyond the end. Interpret a zero total as no visible
matches under the active filters. Report skipped rows and errors for malformed known findings.

MCP listings preview up to 10 file entries and 10 tangle node keys per finding. The `component`
or paired `from`/`to` selectors filter only the requested page. The backend total reflects the
backend category, type and language filters. For a finding's remaining details, call
`architecture_get` with `target: findings` and `cursor` set to its `nextCursor`. Reuse the listing's
project and organization arguments and omit filters, selectors and pagination. Append chunks at
their returned offsets in order, preserving duplicates, until `nextCursor` is absent. If the
finding changes, refresh the listing before continuing. MCP findings results are capped at 64 KiB.
Preserve any reported omissions or size errors.

## Summary and coverage

Read per-language counts of deviations, flaws and smells from the analyzed main branch. Use
`architecture_get` with `target: summary` and an optional `language` when advertised, or
`sonar architecture current get --summary` on compatible CLI builds. An empty summary means no
summary is visible. Report skipped languages and any available coverage and artifact counts. Treat
missing values as unknown. MCP combines artifact counts only when complete and omits the combined
percentage for multiple non-empty languages.

Deviations break down into `structuralDeviation`, `relationshipDeviation` and `assertionDeviation`.
A dependency flagged by both an assertion and the intended model counts in both categories and
twice in the total. An omitted `assertionDeviation` field means the value is unknown.
