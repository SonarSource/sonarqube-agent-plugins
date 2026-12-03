# Findings and summaries

## Findings

Read deviations, flaws and smells from the analyzed main branch with MCP `architecture_get`
and `target: findings` when advertised. The CLI equivalent is `sonar architecture findings get`.
Filter by `category`, `type` or `language` (CLI flags `--category`, `--type`, `--language`).
Report category, type, language, details and relevant files. An `assertionDeviation` identifies
the assertion by `assertionName`, with `fromNodeKey`, `toNodeKey` and the dependency count when
returned.

A count-only request uses a page size of 0 and needs one page. For detail use a positive page size
(MCP caps it at 50). Retain `pageIndex`, `pageSize` and `total` from each response. Keep the same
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
