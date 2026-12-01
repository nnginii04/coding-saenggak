import { useState } from "react";
import type { Step } from "../types";
import { ThinkInput } from "./ThinkInput";
import { QuizCard } from "./QuizCard";
import { Blanks } from "./Blanks";
import { LabEditor } from "./LabEditor";
import { load, save } from "../storage";

// 한 단계 안의 도움은 정답에서 먼 것부터, 학습자가 누른 만큼만 연다.
type Layer = "think" | "hint" | "blanks" | "code";
const LABEL: Record<Layer, string> = { think: "생각 질문", hint: "힌트", blanks: "코드 일부 (빈칸)", code: "이 단계 코드" };

interface Props {
  step: Step;
  slug: string;
  open: boolean;
  status: "known" | "current" | "later";
  myCode?: string;
  onToggle: () => void;
  onPass: () => void;
}

export function StepCard({ step, slug, open, status, myCode, onToggle, onPass }: Props) {
  const layers: Layer[] = [];
  if (step.think.length || step.quiz.length) layers.push("think");
  if (step.hint) layers.push("hint");
  if (step.blanks) layers.push("blanks");
  if (step.code) layers.push("code");

  const levelKey = `${slug}:s${step.id}:level`;
  const [level, setLevel] = useState(() => load(levelKey, 0)); // 지금까지 연 도움 수
  const more = () => { const n = Math.min(level + 1, layers.length); setLevel(n); save(levelKey, n); };
  const shown = new Set(layers.slice(0, level));
  const codeKey = (id: number) => `${slug}:step${id}`;

  return (
    <section className={`band step ${status}`} id={`s${step.id}`}>
      <button type="button" className="stephead" onClick={onToggle} aria-expanded={open}>
        <span className="num">{step.id}</span>
        <span className="t"><b>{step.tab}</b><small>{step.summary}</small></span>
        <span className="tag">{status === "known" ? "이해함" : status === "current" ? "여기서부터" : open ? "접기" : "열기"}</span>
      </button>

      {open && (
        <div className="stepbody">
          <span className="goal">{step.goal}</span>
          <h2>{step.heading}</h2>
          {step.intro && <p>{step.intro}</p>}
          <p className="tip">먼저 혼자 짜 보고, 막히면 아래 버튼으로 도움을 하나씩 여세요. 알겠다 싶으면 거기서 멈추고 직접 쳐 보면 돼요.</p>

          {shown.has("think") && (
            <div className="think"><b>생각해보기</b>
              <ol>{step.think.map((t, i) => <ThinkInput key={i} item={t} storeKey={`${slug}:s${step.id}:t${i}`} />)}</ol>
              {step.quiz.map((q, i) => <QuizCard key={i} quiz={q} />)}
            </div>
          )}
          {shown.has("hint") && <div className="hint"><b>힌트</b><p>{step.hint}</p></div>}
          {shown.has("blanks") && step.blanks && <Blanks code={step.blanks} />}
          {shown.has("code") && step.code && <div><b>이 단계 코드</b><pre>{step.code}</pre></div>}

          {level < layers.length && (
            <button type="button" className="btn more" onClick={more}>
              도움 {level + 1}/{layers.length} 열기: {LABEL[layers[level]]}
            </button>
          )}

          {step.lab && (
            <LabEditor
              lab={step.lab}
              storeKey={codeKey(step.id)}
              myCode={myCode}
              getPrevCode={step.lab.continue_from != null ? () => load<string | null>(codeKey(step.lab!.continue_from!) + ":code", null) : undefined}
              onPass={onPass}
            />
          )}
          {step.pitfalls.length > 0 && <div className="oops"><b>자주 하는 실수</b><ul>{step.pitfalls.map((p, i) => <li key={i}>{p}</li>)}</ul></div>}
          {shown.has("code") && step.lab?.solution && (
            <details><summary>이 단계까지 전체 코드 보기</summary><div><pre>{step.lab.solution}</pre></div></details>
          )}
        </div>
      )}
    </section>
  );
}
