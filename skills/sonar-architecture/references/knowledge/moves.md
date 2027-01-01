# What a move does to the graph

Read when: a component looks misplaced and the misplacement must be explained. Exact arithmetic over the current architecture, not a judgement. Defining a model uses it to diagnose only: proposing or costing a move is restructuring, which this skill does not do yet.

**Before calling a component misplaced, know what its contingent dependencies do.** The elements
caught in a cycle are not the only ones affected by relocating them, and the local
picture reliably gives the wrong answer.

Take the shape: `a -> b -> c`, where `a` and `c` live in container X and `b` lives
in Y. X and Y now depend on each other although nothing cycles at element level.
Read locally, `b` looks misplaced — move it to X and the cycle is gone. But if
twenty other elements in Y also use `b`, that move converts twenty internal
dependencies into Y -> X, which may be worse than the cycle you set out to fix.

**What matters is not how many dependencies move, but which direction the resulting
ones run.** Adding traffic to a direction you intend to keep is cheap; adding it to
the direction you are trying to eliminate is the thing you were fixing.

So costing a move means computing the resulting cross-boundary dependencies **by
direction**, counting every element involved and not only the ones in the cycle.
That costing is restructuring. When defining a model, use it as the reason not to read a
misplacement off the local picture, and do not compute or present a move.

Worked example — two containers inside one Java module, `…cling.extensions` (X) and
`…cling.invoker` (Y), with five elements caught between them:

```
as-is                          X -> Y  w=3   (1 dependency)    Y -> X  w=12  (3)     cyclic
move Y's 2 elements into X     X -> Y  w=29  (8 dependencies)  Y -> X  w=1   (1)     still cyclic, and far heavier
move X's 3 elements into Y     X -> Y  w=0   (0)               Y -> X  w=2   (1)     cycle broken
```

The naive reading moves the smaller component — two elements rather than three — and
that move **does not even break the cycle**, while multiplying the surviving
direction nearly tenfold. The correct move is the larger one, and only the
contingent arithmetic shows it.

---

