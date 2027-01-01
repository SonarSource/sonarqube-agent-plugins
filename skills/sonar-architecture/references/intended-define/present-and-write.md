# 6. Shape the proposal, not just its contents

**Depth is an obligation, not detail.** Giving a component children converts its
internal dependencies from invisible to forbidden (`references/knowledge/depth.md` §3.1).

So: model only as deep as the user has intent to express, and whenever you add
children, propose the relationships among them **in the same edit**.

**A package component always keeps loose code.** Every code container holds at least
one code element directly, so a component given children always retains the parent's
own classes alongside them. If interface control is in play, that loose code is
unreachable from outside unless you give it a child component of its own or narrow
the parent's pattern so it holds nothing directly. The product will not warn about this.

**Interface membership is a traffic claim** (`references/knowledge/interfaces.md` §2.3).
Show the user the share of inbound weight the members absolve before they commit, because
it is the claim they are actually making.

**Target state is legitimate.** A component may name code that does not exist yet; the
gap is reported as an unimplemented component, and that is how an intended end
state is expressed. Propose one when the user has said they want it. This is not
licence to invent — "never invent intent" still holds; it means a component the
user asked for is a valid proposal even though nothing matches it today.

### 8. Write only what was approved

Obtain the complete model, apply only the edits the user specified, preview
without writing, show the diff, and write after the user confirms *that* preview.
A dry run need not show the `interface` and `interfaceAccess` flags, so state them in the
preview: which parents enable interfaces and which named children are non-interface members,
or in one line that every component is `interface: true` and nothing is restricted.

**Say once, in the preview, that flaws and smells can be affected**, in words like these, and do not
predict how: *"This model can also change which flaws and smells are reported after the next
analysis, because they are computed without the relationships it forbids. That does not mean the
code has changed."* Do not name a flaw, a smell or a tangle as the one to watch.

Carry the revision through so a concurrent edit fails the write rather than
silently overwriting it.

Then say that it takes effect at the project's next analysis, and that the
deviations currently shown describe the model in force at the last one. Then follow
step 5 of the edit procedure in `references/intended.md`: re-running the analysis, the
warnings in its log, and the Simple view that hides non-interface members.

**Describe the result in levels.** The model is drawn by levelization too, so give
the user its levels alongside the current architecture's and say where they differ —
that comparison is the clearest statement of what the model asserts. Remember the two
are levelized independently, so forbidding one direction of a mutual pair can leave
them pointing opposite ways (see the warning below).

**Then send them to look at it.** The model is meant to be read, so say what they
will see and what it means:

- the model as written, with each component's description — which is why the
  descriptions are worth getting right (decision E)
- **an interface-enabled component carries an icon**, whose tooltip reads *interface
  design*. Only its interface members are reachable from outside it
- **non-interface members are not shown by default.** **Simple** shows an
  interface-enabled component's interface members only; **Detailed** shows everything
  inside each parent. A child is only a *non-interface member* if it was named and
  not made one — where the only named child is the interface member, Detailed adds
  nothing, so say so rather than sending them looking for what is not there

**Warn them when the two pictures will disagree.** The intended model and the current
architecture are levelized independently, so forbidding one direction of a mutual pair
leaves the model with no cycle and the code with one. The model will lay out in the
intended order; the current architecture is still laid out by its feedback set, which
a cheapest-first cut orients by weight. Measured on maven: the model now reads
api → impl → **compat on top**, while the code's heavier surviving direction points the
other way, so the edge the user just forbade may be drawn running *forward* in the
current architecture and the one they allowed drawn as feedback.

Say so before they look. Unwarned it reads as a bug or as the model not having saved;
warned, it is the clearest possible demonstration of the point — one layout comes from
weight, the other from purpose, and the whole exercise was to state the purpose.

**Use the right word for what the next scan will report**
(`references/knowledge/feedback.md` has the full list). Departures
from the model are **deviations** — **relationship deviations** for a disallowed
dependency or an interface violation, **structure deviations** for a misplaced or
unimplemented component. Flaws and smells are not deviations. "Findings" covers all
three and is the wrong word when you mean only the first.
