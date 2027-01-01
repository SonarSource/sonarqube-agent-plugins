# 6. Write and lifecycle mechanics

Read when: a model already exists, before any write, and when explaining when a change takes effect.

**6.1 A write replaces the whole intended architecture.** Omitted content is removed —
there is no partial update. An empty `models` array deletes **the entire intended
architecture**, not one model within it: `models` is an array nested inside the artefact,
which is the one place the loose use of "model" will mislead you (`references/knowledge/feedback.md` "Model vocabulary"). `set`
accepts the empty array.

**6.1a One perspective per language and qualifier pair. [measured]** A model with two perspectives for the same `(language, qualifiers)` is
rejected: `Duplicate perspective for qualifiers 'namespace' and language 'java'.` A
polyglot project needs one perspective per language, not one per concern.

**6.2 Effect is deferred to the next analysis.** The model is stored
immediately; deviations are recomputed only when the project is re-analysed.
There is no way to score a change in advance through the public surface.

**6.3 Reported deviations belong to the model in force at analysis time.** A
model edited after the last analysis leaves the reported deviations describing a
model that no longer exists, with nothing flagging the mismatch.

**6.3a The revision is a hash of the model's *meaning*, not of its bytes. [measured]** Writing a change and writing it back returned the identical revision,
so it is a content hash rather than a counter. But it normalises:
adding an explicit `interface: false` where the key had been **absent** left the revision
**unchanged**, because both mean non-member.

**So revision equality does not prove the stored JSON is identical**, and it cannot be
used to detect that a write happened. **Compare the fields you care about instead.**

**6.4 The CLI adds a revision for optimistic concurrency.** A stale revision is
refused; a revision-less file is accepted with a warning. The raw API has no
equivalent.

**6.4a Clear-and-rewrite round-tripped losslessly on one model with no `patternId` and no fields the export omits. [measured]** When an edit is semantically equivalent to what is stored — adding an
explicit `interface: false` where the key was absent, say — the write path reports
`"mode": "unchanged"` and stores nothing, because the diff is computed over meaning.
There are then two ways to make it land: bundle it with a real edit, or **clear the model
and write it again**.

Clearing is a write of `{"models": []}`, which reports `"mode": "cleared"` and lists
everything removed; the rewrite then reports `"mode": "created"`. Verified round trip on
maven: 3 components, 8 named children, 19 relationships and 11 descriptions came back
**byte-identical with sorted keys**, and the revision returned to the *same* value it had
before the clear.

Bundle a semantic no-op with a real edit. Offer clear-and-rewrite only as an explicit option
the user asks for (`references/intended-define/build.md` "Clearing the model"), because it
opens a window with no model and drops whatever the export does not carry. It also takes two
revision checks rather than one, so hold the exact payload on disk before starting.

**The four write modes**, worth knowing because `unchanged` is easy to misread as a
failure: `created`, `replaced`, `unchanged`, `cleared`.

**6.6 Deviations are scoped to new code in a pull request. [partly unestablished]** Architecture issues are raised on source files — maven's 315
`maven-core` dependencies carry 137 files — and pull request analysis reports on new
dependencies from the changed code. So an existing deviation on an unchanged file is
not new, and does not appear where developers work.

**Why it matters more than it sounds.** It splits one number into two: a standing
**inventory** on the main branch, and a **flow** of newly introduced deviations at PR
time. The inventory documents outstanding debt; the gate stops it growing. The debt
therefore drains rather than accumulates, and a large explained inventory is a
legitimate state rather than a failed model. `references/intended-define/overview.md`'s "what you are aiming for"
is written against the flow, not the inventory.

**It is also what would make a lock-in edit free.** Naming the children at a scope and
permitting exactly the dependencies that exist raises nothing today, while every pair
left unpermitted becomes a guardrail at the next analysis, and in pull requests if the above holds.

**Unestablished, and it decides the above:** does a deviation resurface as *new* when
someone edits an **unrelated part** of an offending file? Sonar's new-code model is
per-line, so it should not — but architecture issues are attributed to a file plus a
reference, and this has not been checked. If they resurface on file-level change, the
inventory does intrude on pull requests and the two-budget argument weakens. Say so if the user
is relying on it.
