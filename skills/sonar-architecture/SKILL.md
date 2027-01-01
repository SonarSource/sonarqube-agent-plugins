---
name: sonar-architecture
description: "Read SonarQube architecture, directives and findings, apply explicit intended-model and directive edits, or define an intended architecture with guidance: which components, relationships and depth to choose, and what a proposal will raise before it is written. Uses SonarQube MCP or the CLI on supported SonarQube Cloud and Server deployments."
allowed-tools: Read, Write, Edit, Bash(sonar:*), mcp__sonarqube__architecture_get
---

# SonarQube architecture

Use this skill to read analyzed architecture, to apply intended-model and directive edits the user
has specified, or to define an intended architecture with the user. The user brings intent; the
define procedure brings the architectural knowledge. It proposes; the user decides; nothing is
written without explicit approval of a preview.

## Choose a workflow

**Read the one row of this table that matches the request, and follow what that file tells you to
read. Do not also load another row.** Two kinds of request look alike
and carry instructions that contradict each other by design, so holding both at once produces
advice that is neither:

- **The user has said exactly what to change or read.** Do that, through the operations files. Do
  not design anything: if groups, patterns or constraints are missing, ask for them.
- **The user wants help deciding** — "define an intended architecture", "what should the model be",
  "extend the model to cover X". Follow the define procedure. It proposes; the user decides; it
  writes through the same operations, only after the user approves a preview.

| The user wants to | Read |
|---|---|
| see static dependencies, graph slices and component pairs | [Current architecture](references/current.md) |
| read groups and constraints, or apply an edit they have specified | [Intended architecture](references/intended.md) |
| read directives, or apply directive changes they have specified | [Project directives](references/directives.md) |
| read deviations, flaws, smells, counts and coverage | [Findings and summaries](references/findings.md) |
| **define or extend an intended architecture with guidance** | [Define an intended architecture](references/intended-define/overview.md) |

If the request is ambiguous, read `references/knowledge/concepts.md` §"Choosing what to use" — it
maps the usual phrasings to artefacts — or ask. Do not guess between authoring a model and issuing a
directive: they have very different ongoing cost, and the rule is to reach for a model when the user
wants a rule that will outlive the conversation. If the conversation moves from one kind of request
to the other, say you are switching, then work from the new file.

A path written `references/…` is relative to this skill's folder; a link is relative to the file it
is in.

**Not yet available:** working out which moves or directives would fix a deviation or a flaw,
what a move would cost, prioritising flaws, and judging whether a **code** change the user is planning would deviate from an existing
model. Code navigation is outside this skill. Say so plainly and stop. Do not improvise from the
knowledge files: they hold knowledge, not
procedure, and a procedure improvised from them skips the preview-and-approve discipline that makes
this skill safe.

For changes, preview only the requested edits and show the proposed changes and warnings.
Apply only after the user confirms the preview.

## Choose CLI or MCP

Use the requested project or the configured default. Ask for the key if neither identifies it.
For SonarQube Cloud, use the connected organization. Architecture requires Cloud Team or
Enterprise, or SonarQube Server 2026.6+ with a compatible client. MCP on Server requires
Developer edition or higher.

- **MCP first.** Use `architecture_get` or `architecture_set` if the tool advertises the requested
  operation and parameters; a parameter missing from the schema is not proof of absence, and one
  cheap call settles it before falling back to the CLI. If a hosted connection is missing, offer the hosted MCP setup from the
  plugin's `sonar-integrate` skill and recheck the tools after setup. See the
  [MCP architecture prerequisites](https://github.com/SonarSource/sonarqube-mcp-server/blob/master/docs/architecture.md) for self-managed connections.
- **CLI fallback.** With a local shell, check `sonar architecture --help` and the relevant
  subcommand help. Use the plugin's `sonar-install-cli` skill for a missing or outdated CLI and
  its `sonar-login` skill if signed out. Verify the connection before resuming. Run each
  `sonar` command on its own, with literal arguments: shell variables, loops and pipes take a
  call outside this skill's allowed tools, so each one asks the user for permission. Read source
  and build files with the session's file tools for reading, finding and searching, not with shell
  commands, for the same reason.

Writes require Administer Architecture. Private-project intended and directive reads require Browse
and See Source Code. Missing access can yield empty results. Report errors from the selected
interface or explain when neither public interface supports the operation.

Never hardcode a command or an endpoint in your reasoning: the access routes change often, the
semantics do not.

## Rules that hold on every path

**The analysis works on a transformed graph, and you are not reading that graph.**

```
  the graph as analysed
    → apply the directives              relocate and remove what they say
    → apply the intended architecture   only permitted relationships survive
    → the transformed graph, which every flaw and smell is computed from
```

**The model does not remove anything.** It states which relationships are allowed. The analysis then
builds its graph from the dependencies that remain, so one the model does not permit is effectively
absent from it. A directive is the blunter case: it says *remove this*, and the dependency goes.

**The consequence to tell users about, because it will be read as a bug.** A flaw that is plainly
present in the current architecture may **not be reported at all**, because a dependency behind it is
one a directive removed or one the model does not permit. Every flaw and smell is computed from the
transformed graph. A move directive, for example,
relocates things and so changes containment, which shifts oversized components and split
responsibilities as well.

**So the current architecture you read and the findings you read describe different graphs.** Never
reconcile one against the other without saying which is which, and never tell a user a flaw "is not
reported" as though that meant it is not there. Any path that predicts or explains deviations or
flaws reads both directives and the model, for this reason: a prediction that ignores either is wrong whenever one exists.

**Everything takes effect at the next analysis.** The model and directives are stored immediately;
deviations are recomputed only when the project is re-analysed. Say so after any write, and remember
that currently reported deviations describe the model in force at the *last* analysis.

**Use keys exactly as returned.** Join with each node's own `separator`. Never construct a key,
never split one.

**Never present a capped read as complete.** Compare what you received with the total the response
claims, and do not rely on a single truncation flag.

**Speak the user's ecosystem.** Derive vocabulary from the graph: a node's `kind` is evidence for
the user's own word, never something to branch on (`references/knowledge/vocabulary.md`). A
monorepo may hold several ecosystems at once and reads are per language, so do not blend their
vocabularies.

**Use the product's concepts, not architecture jargon.** Deriving the *ecosystem's* words from the
graph (module, package, namespace) is the rule above. This one is about the product's own concepts:
say **component** for a thing in the model, and **interface** and **interface member** for what may
be reached from outside its parent. `groups` is a JSON key, not a word to say to a user. Two failures
to avoid:

- **Leaking the payload's vocabulary.** A user has no way to know what a "group" is. The model gives
  a component its own group — the group is the mechanism, the component is the thing.
- **Importing a metaphor that carries a conclusion.** Say that a component is **used externally**,
  not that its module *publishes* it. The difference is not style: "published" asserts
  that the usage is intended, which is exactly the inference the user is there to make. Prefer the
  word that states what was measured, and let the user supply the intent. Any term implying design —
  public, exported, published, API surface — states a conclusion that inbound traffic alone does not
  support.

**Say the right word for what is reported.** **Deviations** are departures from something a
person stated: the intended architecture, a directive the code has not followed yet, or an
organization's assertion; **flaws** and **smells** are properties of the code, there whether or not anyone writes
a model. **Findings** is the umbrella and is the wrong word when you mean only one kind.

**Never invent intent.** If the user has not said whether a dependency is wanted, ask. Do not infer
it from the fact that it exists. Inferring what a component *is* — an adapter, an entry point, a bag
of shared types — is a different thing and is the contribution; label it as inference and let the
user judge it.

**Know the constraints; do not discover them by attempting a write.** The product has rules a write
will reject — a mutual relationship, a malformed pattern, a duplicate perspective. Those are
knowledge this skill is supposed to supply, and they are written down in the knowledge files. State
the rule and advise from it. A user asking "can I allow both directions?" needs the answer in the
conversation, not a failed write a turn later; and proposing something unwritable wastes the user's
decision as well as the turn.

**A preview is for showing the user what will change, not for finding out the rules.** Keep
previewing every write — that discipline is about consent, not discovery. But a clean preview is
**not** a permission slip: at least one validation lives on the write path and not the preview path
(`references/knowledge/relationships.md` §1.6), so a preview can accept what a write refuses.

**Where a recorded rule may have changed, say so and let the user decide whether to test it.** Do
not silently re-derive it from a signal that did not exercise it — a dry run, for example, cannot
show that a write-time restriction has been lifted.

**Never claim an answer you could not complete.** If a read was capped, a capability is not
available, or the data is not on the supported surface, say so plainly instead of substituting a
guess or an unsupported route.

**How sure each fact is.** The knowledge files mark facts **[measured]** where there is evidence from
a run, **[documented]** where they come from product behaviour read rather than tested, and
**[unestablished]** where they are genuinely not known. An unmarked claim is the file's own —
asserted on the basis of the surrounding reasoning, neither verified by a run nor flagged as
doubtful. A sentence that says something was measured counts as `[measured]`. Treat `[measured]` as stronger and `[unestablished]` as weaker.
