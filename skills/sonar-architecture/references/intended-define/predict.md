# 7. Predict what the proposal will raise

This is the step that makes this capability advisory rather than clerical. No interface
exposes it, so it is computed, by the method below.

**Predict deviations, and only deviations.** They follow from what the user is deciding: the
directives and the model, applied to the dependency graph. Flaws and smells do not get a prediction
(see "What this cannot tell you").

## The method

No interface answers "what would this model raise". It is computed, and computing it is
what makes advice advisory rather than clerical — the alternative is writing a model and
discovering its cost a scan later.

Use it to cost a proposed boundary.

Facts this procedure relies on are in `references/knowledge/levelization.md` (levels, weights, roll-up) and in `references/knowledge/relationships.md` and `references/knowledge/deviations.md` (what a relationship permits, how deviations are classified).

---

## 7.1 — count the directives first

One call. It decides which of two paths you are on, and the difference is large.

**No directives.** The current architecture as read **is** the graph to evaluate. There
is no transformation to perform and no approximation to declare. The contingent-dependency
complication (`references/knowledge/deviations.md` §5.1) cannot arise. Say so with confidence.

**One or more directives.** They relocate and remove *before* the model is evaluated, so
the graph you must evaluate against is not the graph any read interface will give you.
You have to apply them locally, and everything downstream is an approximation — label it
accordingly and more loudly than in the first case.

**Never skip this check.** A prediction made against the untransformed graph is wrong
whenever a directive exists, and wrong silently.

## 7.2 — the evaluation order is the product's, not a precaution

```
  1. the current graph as analysed
  2. apply the directives        — they relocate and remove before anything is evaluated
  3. evaluate the model against the result
```

The analysis evaluates the directive-transformed graph while the read interfaces serve
the untransformed one. Applying a model to the raw graph gives the wrong answer. Never
reorder these.

## 7.3 — evaluate the model against that graph

Three things to work out, in this order:

1. **Membership** — which code each pattern claims. The most specific pattern that
   matches a node wins, and the rest of a component's subtree maps to the parent
   (`references/knowledge/patterns.md` §4.4a). Get this wrong and every number after it is wrong.
2. **Crossings not permitted** — for every dependency whose source and target resolve to
   *different* components, is there a relationship permitting that direction? A dependency is
   judged where source and target are siblings (`references/knowledge/relationships.md` §1.2), so roll it up to the
   level where they meet before asking. No relationship means forbidden; omission is
   prohibition, so silence is a decision rather than a gap. **Do not count a dependency between a
   parent's own loose code and its named child, in either direction**: they are different components
   but not siblings, so it is not judged [measured] (`references/knowledge/depth.md` §3.1a). Check **every** pair of the
   resulting model, the pairs among the components this step adds included, not only new
   against existing.
3. **Interface violations** — for an interface-enabled parent, any dependency entering a
   non-interface member *from outside that parent*. Code not claimed by an interface
   member is unreachable from outside whether it belongs to a named non-interface member
   or to no named child at all (`references/knowledge/interfaces.md` §2.1a).

## 7.4 — quote both numbers, always

- **class-to-class dependencies that would deviate** — this is the **issue** count, since
  one issue is raised per class-to-class edge, filed against the source
- **the reference weight they carry** — the coupling behind those issues

They are not interchangeable and the ratio varies wildly. A module-to-module weight of 20
is one issue if it is a single class pair with twenty references, and twenty issues if it
is twenty pairs with one each. Measured: weight 30 produced **16 issues**; on maven, 1,899
references across 8 module pairs produced **319** issues. **Quoting a weight as an issue
count overstates it, often several-fold.** So count issues as class-to-class pairs per
forbidden direction, from a `from`/`to` breakdown, never from weights or from the classes on
one side: an estimate made that way said about 100 where 122 came, and 21 references gave 3.
A row above leaf level is a floor, not a count. [measured] Floors of 30 and 28 came in at 55 and 34.
So while comparing candidates, quote a floor as "at least N"; for the one being written, walk the
forbidden direction to leaves and quote the count.

**Findings are a third number.** Issues aggregate into findings per boundary, so ~319
issues can be two findings. Say "one boundary violation, in N places" rather than
presenting the issue count as the number of architectural problems (`references/knowledge/depth.md` §3.1c).
On a depth step, an existing deviation whose source or target is the opened component splits
into one per child that carries it, so the deviation count rises while issues do not: count it
rather than saying it is unchanged ([measured] 3 became 6, their 43 issues unchanged).

## 7.5 — walk only as deep as the decision requires

Exactness is expensive, and unnecessary for every candidate but the one being written.

- A boundary's **total weight** is one call — the rolled-up edge in the graph view.
- The **breakdown by child** is one `from`/`to` call, complete and paged.
- An **exact class-pair count** is a recursive walk to leaves, because `from`/`to` returns
  one composition level below its arguments and the level goes ragged where depths differ.
  One module pair on maven was 45 rows and still not at leaves.

So: establish the order of magnitude cheaply while candidates are being compared, and descend for
the one the user picks, or sooner where the answer sits near a threshold that would change their
decision. The exact count arrives free at the
next analysis anyway — and since the model takes effect only then, every prediction was
always provisional.

`pageSize: 0` returns counts without rows on the targets that support it, which is the
cheapest way to size a fan-out before deciding whether to descend into it.

## 7.6 — say "expected"

Never present a prediction as what SonarQube will report. Interface rules, split handling
and weight roll-up all have product-specific behaviour this approximates, and it has been
validated at small scale rather than proven.

**Calibration, two rounds on maven. [measured]** Predicted ~319 disallowed issues and 30
interface violations, measured 319 and 30, but the source split (312/7 against 315/4) and
the finding count (2 against 3) were off; naming eight children then split the one
`interfaceViolation` finding into six with every total unchanged.

**The lesson to carry, beyond the numbers.** Naming children does not change what is
allowed, and it **improves attribution on every deviation kind** — the disallowed findings
split too, with `maven-cli`'s four moving off the parent component and onto `maven-cli`. So a
deeper model gives more specific diagnostics at no cost in permissions. That is worth
telling a user who thinks depth only buys more rules.

**What the two rounds together say about this method:** it is reliable on **totals** and
unreliable on **attribution** — how issues distribute across sources and how they
aggregate into findings. A total counted to leaves has come out exact; quote a breakdown as an
estimate, and both as expected.

## What this cannot tell you

- **What will happen to flaws and smells.** They are computed from the transformed graph, so a model
  or a directive can change which ones are reported, in ways that cannot be worked out here. Do not
  forecast which, how many or in which direction, and do not promise that they will stay the same.
  Give the general comment in `references/intended-define/present-and-write.md` §8 and no more.
- **Whether a deviation is worth fixing.** That is the user's call, and the reason the
  numbers are shown rather than acted on.
- **What the UI will display.** It has its own defaults, which have disagreed with the
  analyser (`references/knowledge/interfaces.md` §2.1b).
