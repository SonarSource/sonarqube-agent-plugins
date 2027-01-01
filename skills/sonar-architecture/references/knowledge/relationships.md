# What an authored model means — relationships

Read when: before proposing, writing or interpreting which dependencies a model permits.

The intended model and directives are separate capabilities, but the evaluation order binds them: the
analysis applies directives and then evaluates the model against the result, so
neither can be reasoned about alone.

---

## 1. Relationships — what "allowed" means

**1.1 Omission is prohibition. [measured]** Any dependency between siblings that
is not in the allowed list is a DISALLOWED deviation. There is no neutral state.

**1.2 Dependencies are judged where the two components are siblings. [documented]**
Sonar rolls a dependency up to the level at which source and target are siblings.
A missing allowed edge therefore blocks sources at *any depth* inside the sibling,
not just its top level.

**1.3 Nothing is inherited. [documented]** Relationships govern one sibling set.
They neither propagate down to children nor up to parents.

**1.4 A parent's relationship covers its children's dependencies across it (§1.2). [measured]**
`parser/jvm -> gctoolkit-api` stayed clean while `gctoolkit-parser -> gctoolkit-api`
was allowed, with weight 597 crossing. Children do not need their own copy of the
parent's relationship to leave the module.

**1.5 Relationship endpoints must exist and differ. [measured]** The clients refuse, at the dry run,
a relationship naming a component that does not exist (`ghost-group -> gctoolkit-api`) and a
self-referential one. The API underneath accepts both and resolves neither, so a model written by
another route may contain them.

**1.6 A mutual pair cannot be named. [measured]**

**This is a rule to know and advise from, not to discover.** `A -> B` together with
`B -> A` is refused by the write path. When a user asks whether both directions can be
allowed, the answer is no, and it should arrive in the conversation — not as a failed write
a turn later. In authoring it matters more: proposing a model containing a mutual pair
spends the user's decision on something that cannot be written.

So when the code shows a mutual pair, go straight to the choice it forces — pick the
intended direction, or leave one end out of the model — and say why the pair itself is not
an option. `references/intended-define/feedback.md` has the options and their costs.

**A clean dry run does not contradict this. [measured]** Dry-running a mutual
pair, both between child components and between two top-level ones, came back **accepted**,
with the pair listed in `added` and no cycle error. **The preview path does not enforce the
cycle check that the write path does.** So a preview that accepts a mutual pair proves
nothing.

Do not infer that the restriction has been lifted from a clean dry run: that signal never tested it.
Previewing is still right, for consent.

**If you think this has changed**, say so and let the user decide whether to confirm it. Do not quietly
re-derive it, and do not tell the user what a future version may allow.

**The behaviour. [measured]**

`A -> B` together with `B -> A` is refused by the write path:

```
400 Constraints 'B' -> 'A' and 'A' -> 'B' in the java/namespace perspective form a cycle.
```

The UI's editor does not offer a mutual dependency either. It is a product decision, not an
oversight.

**It is a fact about the environment rather than about models.** Advise from it; do not
probe for it.

Two consequences while it stands:

- **The check is only on 2-cycles.** `A -> B -> C -> A` is accepted, and so is a
  four-component cycle. So it does not prevent cycles in the model; it prevents the
  shortest one.
- **An existing model containing a mutual pair cannot be edited until the pair goes.**
  Validation runs over the whole resulting model, so any edit — a description, a
  visibility flag — is rejected while both directions are present. Expected rather
  than measured: such models can only predate the check, and none can be created now
  to test with. Worth warning a user before they discover it mid-edit.

---
