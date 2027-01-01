# Flaws and smells — what each finding means

Read when: explaining a flaw or a smell that SonarQube reported. Each is a property of the code: it is reported whether or not anyone has authored a model. Defining an intended architecture does not use this file: cycles between proposed components come from the dependency graph.

| Type in the API | Reported as | What it is |
|---|---|---|
| `tangle` | flaw | classes or files that depend on each other in a cycle |
| `weakTangle` | smell | packages or folders inside one module that depend on each other in a cycle, although no classes cycle |
| `oversizedComponent` | flaw | a component over the product's size threshold; the finding gives its leaf count |
| `splitResponsibility` | smell | a component whose contents fall into separate fragments; the finding gives how many |

**5.0f Tangles and weak tangles. [measured]**

- **A cycle among classes is a tangle, and a flaw.** The cycle is in the code.
- **Inside a module, a cycle between containers with no class cycle beneath it is a weak tangle, and
  a smell.** The cycle comes from how the classes are grouped, which puts dependencies in both
  directions between containers.
- **Both list classes, never containers.** A weak tangle's list is the contents of the containers
  involved, so the containers are not named as such.
- **Between top-level components, no finding of either kind has been observed**, even where two
  depend on each other. Why is [unestablished]. So never read "no tangles" as "the top level has no
  cycles": that answer is in the dependency graph.

**Count the two types separately.** One project, maven, has 27 tangles and 6 weak tangles; calling
that "33 tangles" merges a flaw with a smell.

**How the two are computed. [documented]**

```
tangles are computed on the leaf graph alone, with containment ignored entirely;
containment is then re-attached only to report them — essentially for visualisation.
cycles between sibling containers are detected separately.
```

Checked on maven, by testing whether each reported set contains a cycle using only its
own members [measured]:

```
tangle       27 of 27  contain a genuine class-level cycle
weakTangle    5 of 6   contain no class-level cycle
```

**The sixth is not an exception.** Its three cycling classes are all members of a
reported 12-item tangle as well. A weak tangle lists the *contents
of the containers involved*, so it can incidentally contain classes that are
themselves in a tangle. The two reports overlap by construction, and the class cycle
belongs to the tangle. Do not infer a weak tangle's nature
from whether its member set happens to cycle.

**What the type says about the cause, and what it does not.** Regrouping classes cannot remove a
tangle, because it does not change which class uses which; the tangle is reported wherever its
members sit. A weak tangle depends on the grouping, so a different grouping could remove it. That
does not mean the grouping is what is wrong: everything may sit where it should while some of the
dependencies are simply wrong. Judge the dependencies on their own evidence — weight, direction, and
how many distinct classes carry them.

**What a finding does not say.** Findings do not name the dependencies that close a cycle, so "which
dependency to cut" is not in the data.

**5.0e2 The intended architecture shapes the transformed graph as well.** It does not
remove anything — it states which relationships are allowed, and the analysis builds its
graph from the dependencies that remain. A dependency the model does not permit is
therefore effectively absent from it. A directive is the blunter case: it says *remove
this*. Either way the graph flaws are computed on has had both applied. **[measured]** A
model forbidding five existing directions on a Java project took flaws from 14 to 12 at the
next analysis, with no code change and no directive.

**The trap, and it will be read as a product bug.** A flaw plainly present in the
current architecture can be **missing from the reported findings**, because a dependency
behind it is one the model does not permit or one a directive removed. **Every flaw and
smell** is computed from the transformed graph. A move directive, for example, relocates
things and so changes containment, which moves oversized components and split
responsibilities as well.

Two graphs are on offer and nothing labels them: the current architecture as read, and
the transformed graph the analysis used. Always say which one a statement is about, and
never tell a user a flaw "is not reported" as though that meant it is not there.

**5.0e What a directive does to the list.** Flaws and smells are calculated after directives are
applied, at the next analysis. Users can raise a directive directly from a tangle in the UI.

Effects on the flaw list, at the next scan:

| The directive | The tangle list |
|---|---|
| fully breaks the cycle | the tangle **disappears**, though no code has changed; the work moves to the issue the directive raised |
| partly reduces it | a **smaller tangle** appears in its place |
| partitions it | **several smaller tangles** appear, so the count can *increase* |

**Therefore:**

- **The flaw list and the directive issues are two halves of one backlog.** Reading
  tangles alone understates outstanding work; reading issues alone misses the flaws
  nobody has directed yet. Present both together.
- **Tangle count is not a progress metric.** It falls when an intention is recorded
  and can rise when coupling genuinely improves. Never report it as improvement
  without checking the directive issues alongside.

**What can and cannot be predicted locally.** Whether removing a given edge breaks a
cycle is exact graph theory — strongly connected components — and computable with
confidence. Which findings the product will report is not: its thresholds are not
published. So say "removing this dependency breaks the cycle A -> B -> C -> A", and do not predict the resulting list.

---

