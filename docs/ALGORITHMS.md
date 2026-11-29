# Algorithm reference
Notation: n requests, N transactions, m distinct items/pages, L total transaction items, Ck size-k candidate count, P emitted patterns. Itemsets use mathematical set semantics; repeated items inside one transaction count once. Empty transactions remain in the support denominator. Minimum count is ceil(s × N), with no emitted pattern on an empty database.

## Stable Merge Sort
Problem: order behavioral requests by (host_id, timestamp, original sequence) for sessionization.
Paradigm: divide and conquer. Input: finite sequence and key function. Output: new stable ordered list, with comparisons and recursion depth in a supplied statistics dictionary.

Pseudocode:
```
sort(lo, hi):
  if hi-lo < 2: return
  mid = floor((lo+hi)/2)
  sort(lo,mid); sort(mid,hi)
  merge the two sorted halves into scratch
  copy merged range back
```
Example: [7,2,5,1] → [7,2]|[5,1] → four singletons → [2,7]|[1,5] → [1,2,5,7].
Correctness: induction on range length. Recursive halves are sorted permutations. Choosing the smaller head preserves sorted order and consumes each element exactly once. Choosing the left head on equality preserves stability.
Time: T(n)=2T(n/2)+O(n)=Θ(n log n), all input orders. Auxiliary space O(n) scratch plus O(log n) recursion, excluding returned copy. Advantages: predictable runtime and stability. Limitation: auxiliary buffer and in-memory input. Application: deterministic sessions. VIT: Units I and II.

## Randomized three-way Quick Sort
Problem and interface: same sorting task, with a configurable seed; returns a new list. Pivot randomness never changes correctness.
Paradigm: randomized divide and conquer (Las Vegas).
```
while an unsorted interval exists:
  choose random pivot key
  partition into < pivot | = pivot | > pivot
  push larger side, continue on smaller side
```
Example [2,7,2,1,5], pivot 2 → [1]|[2,2]|[7,5]; sort right with pivot 5 → [5]|[7]; concatenate ordered regions.
Correctness: loop invariant partitions processed elements into keys less than, equal to, and greater than pivot; swaps preserve the multiset. Every partition settles its equal region and reduces remaining intervals. The key includes original sequence for deterministic tied request ordering; the generic algorithm itself is not stable.
Expected time O(n log n), worst O(n²); all-equal input O(n). T(n)=T(a)+T(n-a-e)+O(n); balanced expected partitions give the expected bound. O(log n) explicit stack by processing the smaller partition immediately, plus O(n) returned copy. Advantages: duplicates handled without repeated equal-key recursion, reproducible randomized behavior. Limitation: no worst-case time guarantee. VIT: Units II and VI.

## Apriori
Problem: enumerate every itemset with support ≥ threshold, optionally restricted by maximum size.
Paradigm: level-wise enumeration with downward-closure pruning. Input: transaction iterable, support fraction, size cap, cooperative control. Output: MiningResult with absolute counts, relative support, duration, statistics, status and size restriction.
```
L1 = frequent singleton counts
for k=2 while L(k-1) nonempty and k<=cap:
  join ordered (k-1)-sets sharing their (k-2)-prefix
  remove candidates with any infrequent (k-1)-subset
  scan transactions and count candidate containment
  Lk = candidates meeting minimum count
```
Example T1=ABC, T2=AB, T3=AC, threshold=2: L1={A:3,B:2,C:2}; pair counts AB:2, AC:2, BC:1; prune BC. ABC cannot be frequent because BC is not frequent.
Correctness: support is anti-monotone under inclusion. Every frequent k-set has all frequent (k-1)-subsets, and its two canonical prefix-compatible parents are joined; pruning cannot remove a frequent set. Counting containment yields exact support.
Time: singleton O(L); level k support work O(N Ck k) plus candidate joins and subset pruning (up to quadratic in frontier size before prefix grouping). Potentially exponential candidates/output (up to 2^m−1); this is not a complete standalone runtime expression. Space: transaction sets O(L), current frontier/candidates O(k Ck), and emitted output O(Σ|pattern|). Advantages: transparent baseline and strong pruning at high support. Limitation: repeated scans and candidate explosion. Application: frequent page co-occurrence. VIT: practical pruning application, not a named syllabus algorithm.

## ECLAT
Same mining problem, input and output contract.
Paradigm: depth-first backtracking with support pruning on vertical transaction-ID sets.
```
build item -> set(transaction IDs)
search(prefix, ordered suffix):
  for (item, tids) in suffix:
    emit prefix+item with |tids|
    for each later item:
      intersect its tids with current tids
      retain intersection only if frequent
    recurse on retained suffix; backtrack
```
Example A={1,2,3}, B={1,2}, C={1,3}; AB={1,2} and AC={1,3} qualify at threshold 2; ABC={1} and BC={1} are pruned. Every node extends only with later items, avoiding duplicate patterns.
Correctness: by induction each node's TID set is exactly the transactions containing its prefix. Intersection computes support of each extension. Anti-monotonicity justifies pruning all descendants of an infrequent extension. Canonical order visits every allowed frequent set once.
Time: O(L) vertical construction plus Σ intersection costs over visited extensions. A Python set intersection costs expected O(min(|A|,|B|)); sorting suffix items adds O(m log m). Worst-case search/output is exponential in m, and dense TID intersections can each cost O(N). Space: O(L) vertical sets plus live DFS suffix/intersection sets, depth at most min(m,cap) and output. A loose dense worst-case bound is O(m²N + Pm) including live suffixes/output. Advantages: avoids rescanning full transactions. Limitations: dense vertical intersections and exponential frequent families consume memory. Application: primary mining strategy demonstrating backtracking and pruning. VIT: Unit IV.

## FP-Growth
Same mining problem and interface.
Paradigm: prefix compression and recursive conditional pattern growth.
```
build(paths with weights):
  count frequent items; order each path by decreasing frequency
  insert path in prefix tree; increment weighted counts
  link nodes for each item through header chain
extract(tree,prefix):
  for item in increasing support order:
    emit prefix+item
    collect ancestors of linked nodes as weighted conditional base
    build conditional tree and recurse
```
Example ABC, AB, AC at threshold 2: shared A:3, child B:2 with C:1, and another A-child C:1. C's linked nodes give bases AB:1 and A:1, yielding conditional A:2 and pattern AC:2. B's base A:2 yields AB:2.
Correctness: weighted nodes preserve counts of all paths sharing a prefix. The conditional base of an item contains exactly earlier items co-occurring with it, weighted by multiplicity. Recursing on those bases therefore computes exact extended supports. Fixed tie ordering and suffix decomposition produce each pattern once.
Time: initial frequency count O(L), ordering O(Σ |t| log |t|), insertion O(L), plus analogous work over all conditional bases/trees. Exponential conditional work/output remains possible. Space: initial tree O(L), headers O(m), live conditional structures, recursion and output. Advantages: shared prefixes compress repeated transactions, avoids explicit Apriori candidate frontier. Limitations: conditional trees can expand; no universal superiority over ECLAT or Apriori. Application: third independent frequent-pattern strategy. VIT: practical recursive strategy; not asserted to be explicitly named in syllabus.

## Association rules
Problem: derive A → B for disjoint nonempty subsets of frequent A∪B.
Paradigm: exhaustive proper-subset enumeration with metric filtering. Input: frequent support map, N, confidence/lift minima and display limit. Output: rules sorted by lift then confidence, including support, count and confidence/lift.
```
for frequent union U:
  for each nonempty proper subset A:
    B=U-A
    confidence=count(U)/count(A)
    lift=confidence/(count(B)/N)
    retain if thresholds pass
```
Example: four transactions AB, AB, A, C. B→A has support .5, confidence 1, lift 4/3. A→B has confidence 2/3 and the same lift.
Correctness: enumerating proper subsets produces all disjoint splits; downward closure supplies subset support for a complete mining result. Zero denominators and empty inputs are skipped. The API requires a complete mining run.
Time O(ΣU 2^|U| · |U|) plus rule sorting; space proportional to generated rules before the display limit. Benefit: interpretable relationships; limitation: co-occurrence is neither order nor causation. Application: behavioral page relationships. VIT: combinatorial analysis supporting mining.

## Frequency baseline
Problem: choose up to K pages to cover sessions. Input: transactions and K. Output: selected pages, union coverage, iteration gains and runtime.
Paradigm: individual-frequency heuristic.
```
build page -> session IDs
sort pages by decreasing individual frequency (lexical tie break)
select first min(K,m); compute union
```
Example A={1,2,3}, B={2,3,4}, C={4,5}, K=2: A and B cover 4 sessions, missing session 5.
Correctness: ranks exactly by individual frequency and reports the true union; does not claim optimality. Time O(L+m log m+KN) worst-case union work. Space O(L+N). Advantage: simple reproducible baseline. Limitation: redundancy between popular pages. Application: reference against greedy optimization. VIT: heuristic comparison.

## Exact Maximum Coverage
Problem/interface: choose at most K pages maximizing sessions containing at least one chosen page.
Paradigm: exhaustive combinatorial search.
```
q=min(K,m); estimate binomial(m,q)
reject if estimate exceeds configured budget
for q-page combination:
  compute union of its session sets
  keep a largest union
```
Example above: A+C cover all 5 sessions, giving optimum 5. Empty inputs and K=0 give coverage zero. Equal optima use deterministic enumeration order.
Correctness: every feasible smaller selection can be padded to q without reducing coverage; evaluating all q-combinations includes an optimal selection. Estimated budget rejection happens before enumeration.
Time O(binomial(m,q) q N + L), space O(L+N+q), excluding input. Advantage: certifies optimum for small instances. Limitation: combinatorial explosion. Application: approximation-ratio reference. VIT: Unit V.

### NP-hardness and decision version
Optimization is NP-hard; its decision version asks whether ≤K page sets cover at least B sessions. A selected page list is a polynomially verifiable certificate, hence the decision version is in NP. Reduce Vertex Cover: for graph G=(V,E), create one session per edge; page v contains precisely sessions corresponding to edges incident to v. Set K=k and B=|E|. A k-vertex cover exists iff K pages cover all sessions. The construction is O(|V|+|E|), and proves NP-hardness of the decision version; membership gives NP-completeness.
Example path edges e12, e23, e34: page v2 covers e12,e23; v3 covers e23,e34. K=2, B=3 is yes. K=1 is no. This is a reduction between abstract instances, not a claim that server data itself is a graph's edges.

## Greedy Maximum Coverage
Same coverage interface.
Paradigm: greedy approximation for a monotone submodular objective with a cardinality budget.
```
covered=empty
repeat up to min(K,m) times:
  choose unselected page maximizing |sessions(page)-covered|
  stop if gain=0
  add chosen page; union its sessions into covered
```
Example above: select A (gain 3), then C (gain 2) rather than B (gain 1), covering all 5.
Correctness/guarantee: at any step some optimal page covers at least 1/K of the still-uncovered optimum. Greedy does at least as well in marginal gain. After K steps the uncovered gap is ≤(1−1/K)^K OPT ≤ OPT/e, yielding coverage ≥(1−1/e)OPT. When K=0, zero is optimal. Deterministic lexical ties preserve feasibility and the guarantee.
Time O(K m N + L) worst case with Python set differences; space O(L+N). Advantage: polynomial and bounded quality; limitation: not always exact. Application: model for content placement reach; actual cache hit rate also depends on request repetition, bytes, eviction, freshness and workload. VIT: Units IV and VI.

## Monte Carlo sampled mining
Problem: estimate frequent patterns at bounded cost. Input: full transactions, miner, sample fractions, trial count and seed. Output: exact reference, per-trial precision/recall/F1, support error, runtime/speedup and aggregates with standard deviations.
Paradigm: randomized approximation, sampling without replacement.
```
exact = mine(full dataset)
for fraction in {5%,10%,25%,50%,100%}:
  for trial:
    sample round(N*fraction) transactions with seed+trial
    mine sample at the same relative support
    compare patterns to exact reference
    aggregate complete trials separately
```
Example N=4, sample 50% picks 2 transactions; a true 25%-support pattern may be entirely missed. At 100% the unordered database is identical, so exact counts agree for complete runs.
Correctness: the sample is drawn without replacement using a reproducible PRNG. Within each sample mining is exact; its inferred full-data frequent family can differ. No finite-sample error probability guarantee is claimed. Precision=TP/(TP+FP), recall=TP/(TP+FN), F1 harmonic mean. Empty families score precision=recall=1 if both empty; empty predictions with nonempty truth score precision=recall=0. Support error averages absolute relative-count differences over the union of discovered families, treating absent patterns as zero. Speedup excludes sample selection and loading; exact mining is measured once.
Time: one full mining cost + Σtrial(mining(sample)+sampling cost+comparison work). Space: full transactions, sample, exact/sample result maps. Advantages: controlled workload, repeatable empirical error assessment. Limitations: rare patterns may be missed; speedup may be below one for small data. Contrasts with Las Vegas Quick Sort, whose output remains correct with randomized runtime. VIT: Unit VI.

## Resource semantics
Control objects track cooperative wall time, operations, pattern count and cancellation. Partial mining outputs carry explicit statuses and cannot feed rule generation. The maximum-size restriction is present even on complete results: complete means all qualifying patterns within that chosen size bound. Benchmarks report failures/rejections and actual sizes rather than fabricating data or results.
