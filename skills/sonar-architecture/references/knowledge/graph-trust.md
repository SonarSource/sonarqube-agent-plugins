# Is this graph worth using, and how to measure it

Read when: before describing, measuring or proposing against a project's structure — first, on any project you have not looked at yet.

## Is this graph worth using at all?

**Read this before anything else.** Every other fact here assumes the analyser resolved
the dependencies. Where it did not, the graph is not merely incomplete — it is
*misleading*, because missing dependencies make a structure look cleaner than it is.

**First check the graph is worth advising on.** A scan that did not resolve
dependencies produces a graph full of nodes with few relationships between them, and
a model built on it is worthless — it will miss most of what matters and may show a
clean structure where there is none. Check before advising.

**What starvation is.** A component holding hundreds of code elements that is
connected to almost nothing — in *either* direction, inside or out — is not
plausible. That is the signal. It is deliberately direction-agnostic: a component the
scanner failed to resolve is quiet both ways, so there is no need to separate inbound
from outbound, and trying to will mislead you (see the foundation trap below).

**The test, in 1 + N calls. [measured on maven and flink]**

1. **One call at the top level** — no component, default depth. It returns
   `totalNodes` and `totalEdges` for the **whole** graph, plus `descendants` for
   every top-level node. Global density is `totalEdges / totalNodes`: measured 0.0 to
   0.4 on broken scans against 4.0, 6.3 and 7.4 on usable ones. Near-zero settles it
   immediately; anything else is inconclusive and you continue.
2. **One call per component with 50+ descendants**, with `component` set and
   `depth: 1`. Two numbers come back:
   - **`outsideViewWeight`** — everything crossing that component's boundary, as a
     single **uncapped** figure
   - the **edges among its children** — its internal connectivity

 **Starved** = both low, relative to `descendants`. **Fine** = either healthy.

Bounded and cheap: 4 calls for maven (3 top-level components), about 23 for flink
(22 substantial ones of 32). No whole-graph fetch, and every response is small.

**Why not simply count outgoing dependencies per component — the two traps.**

**The edge cap makes it uncomputable.** A scope returns at most 20 dependencies and
**pagination does not apply to a graph view** — `pageIndex`/`pageSize` are accepted
only for directives, findings and `from`/`to` queries. On flink's top level that is
20 of 173 edges, so 22 of 32 components showed *no* outgoing edge at all. Starvation
and truncation are indistinguishable there. `flink-metrics` is the proof: zero
visible outgoing at the top level, and `outsideViewWeight: 3124` one call down.

**A foundation looks starved.** Maven's `maven-api` has 243 descendants and
**genuinely zero** outgoing dependencies — it is the foundation and uses nothing
else. Any outgoing-per-element rule flags it. One level down it is obviously alive
(`api-core -> api-annotations`, weight 1193). `outsideViewWeight` avoids the trap
because it counts both directions.

**Do not rely on overall density alone either.** The bad scan below averaged 3.6
dependencies per element, which reads as healthy — a few large components carried
nearly all the edges and disguised the fact that most had none. Density only catches
the catastrophic case.

**A missing deployable layer is a second tell.** If the top level is code containers
where the build plainly has modules or projects, the structure was not picked up
either.

**The case that makes this worth doing — historical figures.** Two scans of
the *same* project, 99.8% identical code elements:

```
scan A   15 of 21 substantial components starved   — core: 876 elements, 2 outgoing
scan B    0 of 21                                  — same code, 74% more dependencies
```

Scan A showed **no top-level cycles at all**; scan B showed six. The structure looked
cleaner precisely because the data was worse — which is the trap, because a clean
graph is what the user hopes to see.

If the graph fails these checks, say so and stop. The remedy is a scan with compiled
output, not a model. And if two scans of the same project disagree, prefer the one
with more relationships — resolution failures subtract, they do not add.

Read the current architecture. Start at the top and go down only where the user's
question goes.

---

## Two measures, and they answer different questions

Weight is the reference
count — how much traffic a relationship carries. The number of **distinct code
elements carrying it** is how concentrated that traffic is. Always have both before
judging a relationship:

- carried by **one** element reaching the wrong way — looks like an accident, and is
  cheap to remove
- carried by **forty** — looks like a decision, and forbidding it will produce a
  backlog nobody can action

A heavy relationship concentrated in one place can be the easiest thing to fix in
the model; a light one spread across dozens of elements can be the hardest. Weight
alone will mislead you in both directions.

Both are computable from the current architecture: the relationship you see between
components is the roll-up of the element-to-element dependencies beneath it, so
count them as well as summing them.

---
