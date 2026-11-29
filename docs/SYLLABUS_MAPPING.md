# VIT syllabus mapping
Source verified 29 November 2026: [VIT official syllabus](https://www.vit.edu/computer/wp-content/uploads/2026/01/3.-Syllabus-TY-Final-Year-BTech-2025-26_Ver-3_Modified.pdf), PDF pages 30–32 (printed Computer Engineering pages 11–13).

| Syllabus section | LogScope contribution | Evidence |
|---|---|---|
| Unit I: asymptotic bounds, recurrences, induction | Measured operations, runtime, space; Merge Sort recurrence | sorting statistics, Algorithm Lab |
| Unit II: divide and conquer; Merge Sort, Quick Sort | Stable recursive Merge Sort; seeded three-way Quick Sort | backend/algorithms/sorting |
| Unit IV: greedy and backtracking strategies | Marginal-gain Maximum Coverage; ECLAT depth-first TID intersections | coverage and ECLAT statistics |
| Unit V: NP-completeness and reductions, Vertex Cover | Coverage decision problem and polynomial reduction | ALGORITHMS.md |
| Unit VI: randomized Quick Sort, Las Vegas / Monte Carlo, approximation | Reproducible pivots, sampled mining trials, greedy coverage bound | Algorithm Lab and sampling exports |

Apriori and FP-Growth are practical mining strategies, not claimed to be named syllabus algorithms. ECLAT applies the general backtracking strategy to a new problem, consistent with the syllabus emphasis on applying strategies beyond listed examples. Maximum Coverage similarly applies greedy approximation rather than substituting for the named Vertex Cover approximation exercise.

Dynamic programming is outside the initial scope. A cost-aware 0/1 Knapsack page budget is a possible future extension. No unrelated algorithm is included just to claim coverage of all units.
