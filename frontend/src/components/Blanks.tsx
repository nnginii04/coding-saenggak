import { useMemo, useState } from "react";
import { norm } from "../storage";

/** 코드 안의 [[정답]] 을 입력칸으로 바꿔 직접 치게 한다. */
export function Blanks({ code }: { code: string }) {
  const parts = useMemo(() => code.split(/\[\[(.+?)\]\]/), [code]); // 홀수 칸이 정답
  const answers = parts.filter((_, i) => i % 2 === 1);
  const [values, setValues] = useState<string[]>(() => answers.map(() => ""));
  const [checked, setChecked] = useState(false);
  const correct = values.map((v, i) => norm(v) === norm(answers[i]));
  const score = correct.filter(Boolean).length;

  return (
    <div className="blanks">
      <pre>
        {parts.map((p, i) => {
          if (i % 2 === 0) return <span key={i}>{p}</span>;
          const k = (i - 1) / 2;
          return (
            <input
              key={i}
              aria-label={`빈칸 ${k + 1}`}
              size={Math.max(4, answers[k].length + 1)}
              className={"bl" + (checked ? (correct[k] ? " ok" : " no") : "")}
              value={values[k]}
              onChange={(e) => { const next = [...values]; next[k] = e.target.value; setValues(next); setChecked(false); }}
            />
          );
        })}
      </pre>
      <button type="button" className="btn main" onClick={() => setChecked(true)}>빈칸 채점</button>
      {checked && (
        <span className="blres">
          {score === answers.length ? "모두 맞았어요! 아래 에디터에 직접 쳐 보세요." : `${answers.length}개 중 ${score}개 맞았어요.`}
        </span>
      )}
    </div>
  );
}
