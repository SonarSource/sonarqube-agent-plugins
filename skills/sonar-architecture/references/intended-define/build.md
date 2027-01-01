# 5. Build it so it will actually work

The write path accepts almost any syntactically valid model. It does **not** check
that patterns match anything, or that the shape is one the product can display. The revision stops a
write from landing on top of someone else's edit, but nothing rolls back a bad model, so
these checks are yours or they do not happen.

**Mirror the current architecture's node set.** One node maps to at most one component,
under the key the graph returned. Never invent a node the graph dissolved, and
never skip one it kept. If two components you are adding share a pattern prefix that is
itself a node — `…parser.jvm` and `…parser.unified` both sitting under `…parser` —
**name that ancestor between them**. Attaching both directly to the module is
accepted by the API and produces a model the UI cannot show.

**Know this before you write, rather than reading it off a warning.** Every write returns
a discovery warning for each component attached above its real parent, and that warning is
confirmation, not the mechanism — a model built to be corrected by it is a model proposed
without knowing the rule. Work the ancestor chain out from the keys the graph returned.

A component *may* name code that does not exist yet — see "target state" below. What it
may not do is invent an intermediate container the graph does not have, or stand for more than
one place (next check).

**Use keys exactly as returned.** Join an ancestor chain with each node's own
separator; never construct a key from a package path and never split one. In some
ecosystems the names are genuinely dotted, so a key cannot be taken apart by
inspection.

**Check that every component names a place in the physical structure**
(`references/knowledge/patterns.md` §4.2b). This check is yours because nothing in the product performs it. **It applies to the
first pattern**, which is the component's location; a second pattern that is the source
of a move sits under a different parent by design and is not a second place (next
check).

**Check the pattern count and order: one or two, never more. [measured on gctoolkit, UI-built model]** The UI writes patterns in exactly two ways, and
anything else is a shape it cannot produce:

- **Created** — a component added under a parent gets **one** pattern, implied by its
  position: the parent's pattern plus its own name (`…parser.**`, then
  `…parser.unified.**`). It is redundant with the containment, and must agree with it.
- **Moved** — dragging a component in the editor re-parents it, records a `MOVE_NODE`
  directive, and gives it **two** patterns: the **target first** (implied by its new
  position) and the **source second** (where it was).

So: the **first** pattern must match the component's position in the model tree, and a
**second**, if present, is the source of a move. The second need not match code — once the
move is done it matches nothing, and that is wanted, because code later put back at the old
location is told at once to move. More than two patterns, or a first pattern that
disagrees with the tree, is not a model the UI made.

**To write a move, give the component its target pattern only and record a `MOVE_NODE`
directive. [measured]** A package of three classes written this way raised one S8484 per class, in
one `misplacedComponent` finding at the target, with no S7789, no S8464 and no warning in the
scanner log. The moved code is then judged from its new place: its seven dependencies back to the
module it left were reported as disallowed.

**Preview both writes together, then write the directive first and the model second.** They are
separate writes, so one can fail. A directive alone still tracks the move (second row below). The
model alone reports the target as an unimplemented component and says nothing about the code that
should move there (last row). If the second write fails, say which one is in place.

**Check the destination before writing** (`references/directives.md`): it must not already hold a
child with the moved component's name.

**The two-pattern form is deprecated. [measured]** On a two-pattern moved component
with its directive in place, the scanner logged: *"several patterns per group are deprecated:
to aggregate locations, use one wildcard pattern, and to move code, use directives"*. Read a
two-pattern component as an older editor move and keep it, in order, on a round-trip; where a
directive records the move, say the second pattern is deprecated and offer to drop it. Without a
directive the second pattern is what reports the move (third row), so dropping it drops the move.

Why the order matters, measured by removing one factor at a time from a moved component:

| State | Raised | Required location |
|---|---|---|
| model (two patterns) + directive | S8484 per class, from the **directive** | the directive's target |
| directive only (component removed from model) | the same, unchanged | the directive's target |
| model (two patterns) only | S7789 per class, from the **model** | the **first** pattern |
| model (target pattern only) + directive | S8484 per class, from the **directive** | the directive's target |
| model (target pattern only), no directive | S8464 once, an unimplemented component | none: nothing says what should move |

The directive is applied before the model is evaluated, so while it exists the model's
version is suppressed — the move is reported once. Remove it and the model reports the
same move from its patterns alone, sending code to the first pattern. The architecture
finding is identical in every row but the last (`misplacedComponent` anchored at the target); only the
rule key tells directive from model.

That is the failure in a model written through the API with its patterns in the wrong
order or role. A small Java project's `service` component carried `com.example.application.**`
first — a package that does not exist — and `…service.**` second, with no directive, so
every service class was told to move to `application`, and findings were anchored to a
node no view could draw.

**Constrain every sibling set, not just the top one.** Omission is prohibition at
*each* scope (`references/knowledge/relationships.md` §1.1), so a component whose children are left unconstrained prohibits
everything between them. The check is mechanical: for every component that has
children, list the dependencies between those children in the current architecture
and confirm each one is either allowed or deliberately not. Nesting a component is what
creates the obligation, so do it when you add children, not at the end.

What this costs if skipped is not a detail. A role-based grouping of maven's 29
modules constrained only at the top looked complete and would have raised **677
DISALLOWED issues** at the next scan — 22 module-to-module relationships, 677
class-to-class dependencies between them, and 16 of the 22 inside a single component.
The model was not wrong about the architecture; it had simply not been asked what
sits inside each component.

The reverse of the same rule is why cross-component dependencies need no such care: a
dependency is judged where source and target are siblings (`references/knowledge/relationships.md` §1.2), so one relationship
between two top-level components covers every dependency between anything inside them,
at any depth.

**Check every pattern is well formed — and that depends on whether the component is
composite or a leaf.**

- **A composite component** — one standing for a package, folder, module or namespace and
  everything under it — **must end in a wildcard** following `:`, `.` or `/`. Without one
  it matches no subtree.
- **A leaf component** — a single class or file — **is named by its exact key, with no
  wildcard.** `gctoolkit-api:com.microsoft.gctoolkit.GCToolKit` resolved as a component,
  carried a relationship, and raised a deviation against its own key. [measured]

**Not every pattern needs a trailing wildcard — a leaf takes none**, and getting this wrong has a cost beyond pedantry: a loose entry-point class sitting beside its packages can be named as its
own component, which is a remedy for the loose-code trap in `references/knowledge/interfaces.md` §2.5.

**A wildcard on a leaf matches nothing. [measured]** The analyser reads the trailing wildcard as "find a subtree", and a class is
not one. `references/intended.md` states the rule — "exact leaf patterns are valid; never
append `**` blindly". What the measurement below adds is the *failure mode*, which that file
does not describe. Changing one pattern from
the bare key to `...GCToolKit.**` and rescanning produced the whole failure chain:

```
pattern matches nothing
  -> component reported unimplemented
  -> the class falls back to the parent at assignment (`references/knowledge/patterns.md` §4.4a)
  -> in an interfaceAccess parent it is unreachable from outside (`references/knowledge/interfaces.md` §2.5)
  -> legitimate outside use of the entry point is flagged as an interface violation
  -> reported against the PARENT component, not the class
```

So the two forms are not interchangeable and the wrong one fails *silently in the model*
and loudly a scan later, against the wrong component. **Use the key exactly as the graph
returned it** (`references/knowledge/keys.md` §8.1) and add a wildcard only where you intend a subtree.

**You can tell whether a pattern will match before you write it, so do.** The rule is
mechanical — a composite takes the node's own separator followed by `**`; a leaf takes the
key exactly as the graph returned it. Check each pattern against the key it came from and
you do not need the product to tell you.

The preview will also tell you, as it happens: the warning *"Group X is under a different
parent from discovery"* appears only where a pattern resolves to a discovered node, so its
absence for a component you expected to match is a non-match signal. **Use that to confirm,
not to decide** — it is a side effect of that warning rather than its purpose, and `references/intended.md` cautions that an unavailable discovery check proves nothing either way.

Whether a pattern matches anything is the user's business; whether it is well formed is
yours.

**Check every child carries an explicit `interface` flag**, `true` or `false`. Omitting
it is semantically correct and makes the UI display the child as an interface member —
the opposite of what the analysis enforces (`references/knowledge/interfaces.md` §2.1b).
**Write `true` unless the parent has `interfaceAccess` and this child is a non-interface
member** — never `false` on a top-level component or under a parent without interfaces
enabled (`references/knowledge/interfaces.md` §2.1b, "Which value depends on the parent"). This also applies to any model you
read back and rewrite: the export omits the flag for non-members, so normalise before
writing.

**Check every relationship's endpoints resolve** to components named in the same
perspective, and that none points a component at itself. Both clients refuse such a relationship at
the dry run [measured], so getting it right first saves the user a failed preview.

**Preserve imported organization patterns — `patternId`.** An
organization can supply patterns that a project's model links to by `patternId`, and the
server resolves their children. Because a write **replaces the complete model**, these are
exactly the thing a careless round-trip drops. The clients return this warning:

> *Imported organization patterns remain linked by patternId. Exported imported child
> groups must remain unedited or be omitted; they are excluded from writes. Keep patternId
> to preserve the reference; imported contents cannot be edited here.*

So: **keep `patternId` on any component that carries one**, leave imported children
unedited or omit them, and do not substitute expanded children for the referenced pattern —
the server resolves it and your expansion will not replace it. Treat an imported component
as read-only. `references/intended.md` states this too. A test project without imported patterns will not show the problem, so do not take a clean run as evidence it cannot happen.

**One model per language and qualifier pair.** A duplicate pair is rejected; a
polyglot project needs one perspective per language.

**Clearing the model is supported — make it deliberate.** An empty models array
clears the whole model through a delete, and a user who wants to start over is
entitled to ask for exactly that. Treat it like any other destructive edit: preview
it, show what will be removed, and write only on confirmation of that preview. Say
that the current model will be gone and that nothing changes in reporting until the
next analysis.

What must never happen is an empty model arriving as a *side effect* — from a
filter that matched nothing, a failed merge, or a read that returned less than you
assumed. Before writing an empty model, confirm the user asked to clear it. If they
did not, you have a bug, not an edit.
