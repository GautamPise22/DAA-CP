import { useState } from "react";
const lessons: Record<string, { title: string; steps: string[] }> = {
  merge: {
    title: "Merge Sort · divide and conquer",
    steps: [
      "Input [7, 2, 5, 1]",
      "Split → [7, 2] | [5, 1]",
      "Split → [7] [2] | [5] [1]",
      "Merge → [2, 7] | [1, 5]",
      "Merge → [1, 2, 5, 7] · take the left element on ties",
    ],
  },
  apriori: {
    title: "Apriori · candidate generation",
    steps: [
      "T1={A,B,C} · T2={A,B} · T3={A,C} · threshold=2",
      "Count singletons: A:3, B:2, C:2",
      "Join L1 → candidates AB, AC, BC",
      "Count pairs: AB:2, AC:2, BC:1 · prune BC",
      "ABC is pruned: subset BC is not frequent",
    ],
  },
  eclat: {
    title: "ECLAT · intersection and backtracking",
    steps: [
      "A={1,2,3} · B={1,2} · C={1,3} · threshold=2",
      "Visit A: support=3",
      "A ∩ B = {1,2} → emit AB:2",
      "A ∩ C = {1,3} → emit AC:2",
      "AB ∩ C = {1} → prune ABC; backtrack",
      "B ∩ C = {1} → prune BC",
    ],
  },
  fp: {
    title: "FP-Growth · tree construction",
    steps: [
      "T1={A,B,C}, T2={A,B}, T3={A,C}; support=2",
      "Frequency order: A:3, B:2, C:2",
      "Insert T1: root → A:1 → B:1 → C:1",
      "Insert T2: root → A:2 → B:2",
      "Insert T3: A:3 gets a second branch C:1",
      "C header links both C nodes; conditional bases {A,B}:1 and {A}:1",
      "Conditional tree: A:2 → emit AC:2; B drops below support",
    ],
  },
  greedy: {
    title: "Maximum Coverage · marginal gain",
    steps: [
      "A={1,2,3}, B={2,3,4}, C={4,5}; K=2",
      "Start: no sessions covered",
      "Choose A: gain 3; covered={1,2,3}",
      "Recompute: B gains 1, C gains 2",
      "Choose C: covered={1,2,3,4,5}; coverage=100%",
    ],
  },
};
export default function Education() {
  const [lesson, setLesson] = useState("merge"),
    [step, setStep] = useState(0);
  const current = lessons[lesson];
  return (
    <div>
      <div className="controls">
        <label>
          Controlled example
          <select
            value={lesson}
            onChange={(e) => {
              setLesson(e.target.value);
              setStep(0);
            }}
          >
            {Object.entries(lessons).map(([k, v]) => (
              <option key={k} value={k}>
                {v.title}
              </option>
            ))}
          </select>
        </label>
        <span className="badge">Educational fixture · not benchmark data</span>
      </div>
      <div className="lesson">
        {current.steps.slice(0, step + 1).map((s, i) => (
          <div key={i} className={i === step ? "active-step" : ""}>
            <span>{i + 1}</span>
            {s}
          </div>
        ))}
      </div>
      <div className="controls">
        <button disabled={!step} onClick={() => setStep(step - 1)}>
          Back
        </button>
        <button
          disabled={step === current.steps.length - 1}
          onClick={() => setStep(step + 1)}
        >
          Next step
        </button>
        <button onClick={() => setStep(0)}>Reset</button>
      </div>
    </div>
  );
}
