# 2. Interfaces — what may be reached from outside a component

Read when: the inside of a component should be reachable only through some of its members, interface flags are already in use, the code already declares a public/internal split, or a visibility step is being costed.

**UI vocabulary, matched here.** The parent carries a switch called **"Enable
interfaces"**, visible in edit mode; once set, the component shows an icon whose tooltip
reads **"interface design"**, which is also the name of rule `S8487`. Its children are
then each an **interface member** or a **non-interface member**. Say *interface-enabled*
for such a parent, and *interface member* / *non-interface member* for its children —
not public, private, visible or hidden.

**2.1 Two fields, two jobs. [documented]** `interface: true|false` marks a child as an
interface member. `interfaceAccess: true` **on the parent** is what enables interfaces
there and activates per-child checking. Neither works alone: a non-interface member
inside a parent that does not have interfaces enabled is not enforced.

**2.1b Always write `interface` explicitly, on every child. [measured]**
There are three stored states and two readers that disagree about one of them:

| Stored | Analyser | UI |
|---|---|---|
| `interface: true` | member | member |
| `interface: false` **present** | non-member | private |
| key **absent** | **non-member** | **member** |

The analyser's reading is the real one: a child without the key is enforced as a non-member. But
the UI draws a keyless child as a member, so a model
written without the flag displays the opposite of what it enforces.

So: **emit the flag on every child, `true` or `false`.** It changes nothing semantically
and makes the picture match the enforcement.

**Which value depends on the parent.** The flag means something only on a child of an
interface-enabled parent: there, `true` for an interface member and `false` for a
non-interface member. Everywhere else write **`true`** — on every top-level component,
which has no enclosing component that could enable interfaces, and on every child of a
parent without `interfaceAccess`. There no access is checked, so `false` enforces nothing,
but the UI still draws it as private, and the default Simple view hides private components:
a model written all `false` displays as empty though it is stored and raising deviations.
[measured]

**The general form of this: *"Unknown fields omitted by the public export cannot be preserved"* (`references/intended.md`). [documented]** The interface key is one
instance of a wider rule — a read-modify-write cycle silently drops anything the public
export does not carry. So a round trip is not lossless, and the loss is invisible. Where
a field matters, write it explicitly rather than trusting the export to round-trip it.

**And normalise after every read.** The public API's own export omits the key for
non-members, so a read-modify-write cycle silently reverts the display. After reading a
model and before writing it back, set `interface: false` on every child of an
interface-enabled parent that lacks the key, and `interface: true` on every other
component that lacks it.

**One trap when testing this:** a write whose only difference is absent-to-`false`
returns `"mode": "unchanged"` and stores nothing, because the diff is computed
semantically. That is not the flag being rejected — it is there being no change to make.
Include it alongside a real edit, or it will look as though the workaround does not work.

**2.1a Anything unnamed is a non-interface member, so name only the interface members.** Inside a parent with `interfaceAccess: true`, any child that
is **not** named is treated as a non-interface member automatically. You do not have to list
every child to lock a component down — list the ones that are the front door and stop.

This changes the cost of using visibility considerably. Maven's implementation
component has nine modules and one legitimate front door; expressing "only core is
reachable from outside" needs **one child component**, not nine. It also keeps
`references/knowledge/depth.md` §3.1's bill down, because the children you did not name bring
no relationships with them — but see `references/knowledge/depth.md` §3.1a for what naming
also decides.

**2.2 The two mechanisms are complementary, not layered. [documented]**
- interface flags block access from **outside** the parent component
- the allowed list blocks access **between siblings** of that parent

A component has interfaces disabled unless `interfaceAccess` is set on it, and setting it
governs that component's **direct children only**.

**So enabling interfaces constrains only dependencies from the component's siblings** (and
their contents) into it. A component with no siblings — a single top-level component
wrapping the whole model, for example — has nothing outside it to constrain, so enabling
interfaces there changes nothing. It is not wrong, just noise: do not propose it.

**2.3 Membership is load-bearing and silent. [measured]** Three gctoolkit scans
differing only in interface fields:

| run | `Api.interfaceAccess` | members | INTERFACE | DISALLOWED |
|---|---|---|--:|--:|
| A | `true` | Event, Time | **11** | 14 |
| B (control) | absent | — | **0** | 14 |
| C | `true` | none | **18** | 14 |

`Parser -> Api/Event` carries 2,235 weight over 204 references — the heaviest
dependency in the project — and raises nothing in run A because `Event` is a
member. Run C proves membership did that work, not a size threshold.

Run C blocks 3,838 weight of inbound traffic; run A blocks 858. The two members
carry 2,980, **78% of everything entering the module**, through two of its six
packages.

> That ratio is the architectural statement. Marking a component an interface
> member does not say "this is public"; it says "this is where the traffic should
> go". Show the user that percentage before they commit, because
> it is the claim they are actually making.

**2.3a The share already through the entry points predicts the violations. [measured]**
On a TypeScript monorepo, 117 of the 118 dependencies from sibling packages into one package
went through its two entry files (`index.ts`, and an `internal.ts` its manifest exports for
siblings). Setting `interfaceAccess: true` on the package and `interface: true` on those two
files raised exactly the one left over: 1 `interfaceViolation`, one issue per dependency,
keyed from the consumer's deepest modelled ancestor (an unopened package) to the non-interface
child it reached. So measure that share before proposing the statement; it is both the cost
and the evidence that the surface is real.

**2.4 `interfaceAccess` with no members makes everything inaccessible.
[measured]** Run C. The UI warns about it, and it behaves as warned.

**2.5 Loose code in an interface-enabled parent is unreachable from outside by default. [measured]**
`interface` is a flag on a *component*, and code claimed by the parent's
broad pattern but by none of the children's narrower patterns is in no child component —
so it cannot be made a member. Two of run A's eleven issues target
`gctoolkit-api` itself (`GCToolKit`, `online.statistics`, `parser.datatype`).

There are two remedies: give that code a child component of its own and mark it a
member, or narrow the parent's pattern so it holds nothing directly. **The UI
does not mention this.** A broad parent pattern plus a few narrower children is the normal shape.

**For a single class, the first remedy works, and the syntax is the part that matters [measured]**:
the pattern is the key **exactly as the graph returned it, with no trailing wildcard**
(`gctoolkit-api:com.microsoft.gctoolkit.GCToolKit`). With it, the entry point was an
interface member and outside use was clean. Change that one pattern to `...GCToolKit.**`
and it matches nothing, the class falls back to the parent, and legitimate outside use is
reported as an interface violation against the *parent*. The failure is silent in the model. See
`references/intended-define/build.md`.

**2.5a Unnamed children being inaccessible from outside is the feature** (§2.1a and
`references/knowledge/patterns.md` §4.4a): code that no child claims simply belongs to the parent.
What §2.5 adds is narrower: code sitting directly in the parent cannot be reached at all without one
of the two remedies. So check whether a parent holds code directly before
controlling it. Maven's three aggregators hold none, which is why visibility is
clean there; gctoolkit's API module held three such things, which is why it was not.

**2.5b The UI shows an interface-enabled component two ways.** The intended
architecture view has a **simple** and a **detailed** setting. Detailed shows
everything inside each parent; simple shows, for an interface-enabled parent, **only its
interface members**. So a user looking at simple sees the component's public surface and
nothing else — which is the view that makes a visibility statement legible. **Simple is
the default**, so whenever a model has non-interface members, tell the user they are
hidden there and visible by switching to **Detailed**; otherwise components they agreed to
look as though they were never written.

**2.6 Whether visibility can be expressed without child components. [unestablished]**
Every run that produced INTERFACE issues had children already. It is not known whether `interfaceAccess` can express a surface without paying
`references/knowledge/depth.md` §3.1's cost, so do not offer that as a cheap step.

---
