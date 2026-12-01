import { useState } from "react";
import type { Quiz } from "../types";

export function QuizCard({ quiz }: { quiz: Quiz }) {
  const [picked, setPicked] = useState<number[]>([]);
  const last = picked.at(-1);
  return (
    <div className="quiz">
      <p><b>Q. {quiz.q}</b></p>
      <div className="opts">
        {quiz.options.map((o, i) => (
          <button
            key={i}
            type="button"
            className={picked.includes(i) ? (o.correct ? "right" : "wrong") : ""}
            onClick={() => setPicked([...picked, i])}
          >
            {o.text}
          </button>
        ))}
      </div>
      {last !== undefined && <div className={"fb " + (quiz.options[last].correct ? "ok" : "no")}>{quiz.options[last].why}</div>}
    </div>
  );
}
