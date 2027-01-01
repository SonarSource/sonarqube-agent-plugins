# 8. Component keys — how to use them, and why

Read when: before writing any pattern or key, and whenever a key looks wrong.

### 8.1 The rule

> **Use component keys exactly as the CA returns them. Never construct a key from
> a package path, and never split one into path components. Build patterns by
> joining the ancestor chain using each node's own `separator` field.**

Read the output rather than predicting it: how the graph groups things can change.

Corollaries:

- **One CA node maps to at most one IA component, and a component stands for one place.**
  Its pattern covers that node's whole subtree, which is how `maven-compat-modules` covers
  thirteen modules. **The CA fixes the vocabulary; the model is still a design choice.**
- **Never split one CA node into a chain of path components.** That is the only way
  to create a single-child chain, and it is what makes the model view render
  `first/.../last` with the middle names only in a tooltip.

### 8.2 Why — current understanding, do not rely on it

Rationale only, **not** something to reason from; it may change.

**A package node exists if and only if it directly contains at least one class.**
Verified across 258 package nodes in gctoolkit and maven: zero hold no class.
Packages holding only sub-packages are dissolved entirely — not merged into a
single child — and **all** their children are promoted to the nearest surviving
ancestor, which may be the module, each carrying a fully-qualified dotted name.

Proof that it is dissolution and not chain-merging: the `gctoolkit-integration`
module's children are three dotted packages (`…integration.aggregation`,
`…integration.collections`, `…integration.shared`) with **no `…integration` node**
between them and the module. Modules are never dissolved or merged into packages.

The rules, as the product's display applies them: the current-architecture view compresses a
single child of the same kind with no edges on either; the intended-architecture view does the
same, joins the names with `/`, shows three or more segments as `first/.../last`, takes
`interface` from the top of the chain and points `constraintKey` at the top. Model compression
is on in the Simple view, which is the default. [documented]

### 8.3 The consequence that is not cosmetic [measured]

Because a package node always holds at least one class directly, **any package
component given children will retain loose code in the parent**. `references/knowledge/interfaces.md` §2.5's unreachable-leftovers trap is therefore unconditional for package-level interface
control, not occasional. `com.microsoft.gctoolkit.parser` holds **37 classes
directly** plus five sub-packages — that is the "residue" compartment, and it is
why naming `jvm` and `unified` produced three of the five new DISALLOWED pairs. Those pairs
arose in a model that skipped the parent package; with the parent named, loose code formed none
(`references/knowledge/depth.md` §3.1a); whether that is the cause is unestablished.

### 8.4 Confirmed across ecosystems [measured]

Checked by reading the current architecture of each language.

| Language | Graph | Kinds | Containers | Zero leaves directly |
|---|---|---|---|---|
| TS | file_graph | folder, file | 99 | **0** |
| PY | file_graph | folder, file | 5 | **0** |
| JS | file_graph | folder, file | 55 | **0** |
| C# | namespace_graph | module, namespace, class, interface | 26 | **1 — the module** |
| Java | namespace_graph | module, package, class, … | — | module only |

Generalised rule: **every container below module level holds at least one leaf
directly; modules are exempt** and may contain only containers
(a C# solution's project, `gctoolkit-api` in Java). So §8.3's
loose-code consequence applies to folders and namespaces exactly as it does to
packages.

**Separators vary by kind, not only by language**, and every node carries its own:

```
TS / PY / JS   folder, file                       "/"
C#             module ":"   namespace, class      "."
Java           module ":"   package, class, enum  "."
```

Hence the rule in §8.1 joins with the node's `separator` field rather than a
per-language table — nothing to maintain and nothing to go stale.

C# makes "never split a key" non-negotiable: its namespaces are genuinely dotted
(`Company.Product.Framework.AspNetCore.Mvc`), so compression is
indistinguishable from the real name by inspection. Reconstructing a hierarchy
from the text would be wrong, and silently so.

---
