# Cycles — how many there are, and which are real

Read when: a scope has a cycle or feedback, before saying how many cycles there are or which of them are real.

Levelization tells you *that* a scope has cycles. These are the facts needed to read
that honestly before anyone proposes a remedy.

**Where the build tool already forbids cycles, feedback is a grouping artefact.**
Some build systems — Maven among them — refuse a cyclic dependency between build
units outright. Where that holds, the leaf build units *cannot* cycle, so any
feedback you see between higher-level groupings must come from how those units are
grouped, not from the dependencies. You can say that with confidence rather than
hedging.

Measured on two Maven projects:

```
project A   leaf build units: 0 cycles     top-level groupings: 1 cycle
project B   leaf build units: 1 cycle*     top-level groupings: 14 cycles
```

\* and that one turned out not to be real — see vendored code below. So every
top-level cycle across both projects was a grouping artefact.

**Count every cycle, not just mutual pairs.** Two components depending on each other
is the obvious case and the easy one to find. Longer cycles — A to B to C and back
to A — are just as real and easier to miss. One project showed 6 mutual pairs and
**14 cycles in total**.

**Watch for patched or vendored third-party code.** Projects often patch a library
class by copying it into their own source under the library's own package. When two
build units each patch different classes of the same library, a reference from one
patched class to an unpatched one can be resolved to **whichever unit happens to
contain a class of that name** — even a unit that is not on the compile classpath.
The result is a dependency that does not exist in the build.

The apparent leaf-unit cycle above was exactly this: three dependencies, every one
involving a patched class of the same SQL library, against 218 real dependencies the
other way. The source unit had no build dependency on the target at all; it depends
on the library itself.

The tell is a third-party package name appearing inside your components, or as a
top-level component in its own right. Check the build configuration before believing
such a dependency: if the target unit is not on the source unit's classpath, the
dependency is spurious and must not drive a model.

**Depth changes the odds.** Cycles between top-level components are often grouping
artefacts. Cycles between packages or folders are common in almost every project and
more often real. So the deeper you model, the more likely you are to meet something
that needs code to change — which is a reason to be cautious about depth, and a
reason to stop and say so rather than model through it.

---
