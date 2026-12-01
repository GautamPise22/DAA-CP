# LogScope documentation

Updated 2 December 2026. Start with the consolidated report for the academic narrative; use the technical chapters for implementation and verification details.

| Document | Purpose |
| --- | --- |
| [Viva and implementation guide](VIVA_GUIDE.md) | Mermaid diagrams, algorithm choices, worked examples, log normalization/aggregation and 50 viva answers |
| [Project report](PROJECT_REPORT.md) | Objectives, background, architecture, algorithms, actual results, verification and limitations |
| [Editable Word report](LogScope_Project_Report.docx) | Formatted academic report with native footnotes and comparison tables |
| [Architecture](ARCHITECTURE.md) | Processing boundaries, storage, job execution and API/UI integration |
| [Algorithms](ALGORITHMS.md) | Pseudocode, worked examples, correctness, complexity and coverage reduction |
| [Datasets](DATASETS.md) | NASA/BMS acquisition, checksums, manual placement and preprocessing scope |
| [Experiments](EXPERIMENTS.md) | Timing/memory methodology, saved configurations and reproduction |
| [Syllabus mapping](SYLLABUS_MAPPING.md) | Implemented applications mapped to the official VIT DAA syllabus |
| [UI design](UI_DESIGN.md) | Information hierarchy, colour semantics, interactions and current brand mark |
| [Limitations](LIMITATIONS.md) | Modeling assumptions, memory/resource bounds and unvalidated scope |
| [Progress](PROGRESS.md) | Current status and chronological implementation/verification history |
| [Implementation plan](IMPLEMENTATION_PLAN.md) | Original phased development plan |

The repository preserves 90 measured benchmark configurations: 86 complete, two exact-search budget rejections and two Apriori operation limits. See [Progress](PROGRESS.md) for dated test results and subsequent interface verification. Report tables summarize saved measurements rather than new runs; raw evidence remains in results/benchmarks.json, results/benchmarks.csv, results/validation.json and results/bms-validation.json.
