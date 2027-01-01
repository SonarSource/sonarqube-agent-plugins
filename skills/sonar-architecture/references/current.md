# Current architecture

Read only the scope the user requests. For current architecture, use only the bounded CLI or MCP
read operations. The clients cap nodes, dependencies and feedback pairs before exposing the response to the agent;
this is a node limit, not an absolute token budget. Preserve returned limits, omissions,
truncation and partial-view warnings.

Do not bypass those limits by fetching raw current-graph endpoints, requesting an unbounded
graph, or assembling all slices into the agent context. Use a specific bounded slice when more
detail is needed. MCP `architecture_get` with `target: current` caps the overview at 150 nodes.
Narrow by exact returned `component` or by `language` and follow any drill-down and truncation
metadata. Report the results as static dependencies.

These reads return the code **as analysed**. The analysis evaluates the graph with directives
applied, and the intended architecture editor offers nodes from that graph. So when directives exist,
an intended model may legitimately name a node that these reads do not return, such as a move or
rename target, and findings may be keyed to such nodes. Do not report those patterns or keys as
broken.

## Focused dependency queries

To inspect a dependency between two known components, use MCP `target: current` with `from`,
`to`, `pageIndex` and `pageSize` when advertised. The CLI equivalent is
`sonar architecture current get` with `--from`, `--to`, `--page` and `--page-size`.
Use exact source and destination keys, which include descendants. Leave the component filter unset.
Depth 1 groups by the endpoints' direct children and preserves leaf endpoints. Increase depth
or select a returned pair for detail. Ancestor/descendant aggregate rows are omitted. Increase depth
to inspect their internal dependencies. Retrieve the relevant pages using at most 20 rows per
page. Compare revisions across pages and restart if they change. Specify the language if the
pair is ambiguous. Choose a bounded overview slice for container-level relationships.

**To list every dependency inside one component, pass its key as both `from` and `to`.** The rows
are the dependencies among its children, paged to the end, so the overview's dependency cap does not
apply. [measured] One package whose overview omitted 162 of 182 dependencies returned all 182. A
component with a single child returns none: use the child's key. The top level has no key, so this
does not reach it.
