import { useState } from "react";
import type { Step, Workbook } from "../types";
import { ProblemCard } from "../components/ProblemCard";
import { ThinkInput } from "../components/ThinkInput";
import { Blanks } from "../components/Blanks";
import { QuizCard } from "../components/QuizCard";
import { LabEditor } from "../components/LabEditor";
import { load, save } from "../storage";

// TODO: 수제 시제품의 "프로그램 구조 지도"(StructureMap)는 연습장 JSON에 map 필드를 추가한 뒤 옮긴다.

export function WorkbookPage({ wb, slug }: { wb: Workbook; slug: string }) {
  const doneKey = `${slug}:done`;
  const [done, setDone] = useState<Record<string, boolean>>(() => load(doneKey, {}));
  const mark = (id: string, v = true) => { const next = { ...done, [id]: v }; setDone(next); save(doneKey, next); };
  const total = wb.steps.length + (wb.exercises.length ? 1 : 0);
  const count = Object.values(done).filter(Boolean).length;
  const codeKey = (id: number) => `${slug}:step${id}`;

  const renderStep = (s: Step) => (
    <section className="band step" id={`s${s.id}`} key={s.id}>
      <span className="goal">{s.id}단계 목표: {s.goal}</span>
      <h2>{s.heading}</h2>
      {s.intro && <p>{s.intro}</p>}
      {s.think.length > 0 && (
        <div className="think"><b>생각해보기</b>
          <ol>{s.think.map((t, i) => <ThinkInput key={i} item={t} storeKey={`${slug}:s${s.id}:t${i}`} />)}</ol>
        </div>
      )}
      {s.quiz.map((q, i) => <QuizCard key={i} quiz={q} />)}
      {s.blanks && <Blanks code={s.blanks} />}
      {s.hint && <details><summary>힌트</summary><div><p>{s.hint}</p></div></details>}
      {s.lab && (
        <LabEditor
          lab={s.lab}
          storeKey={codeKey(s.id)}
          getPrevCode={s.lab.continue_from != null ? () => load<string | null>(codeKey(s.lab!.continue_from!) + ":code", null) : undefined}
          onPass={() => mark(String(s.id))}
        />
      )}
      {s.lab?.solution && <details><summary>그래도 막히면 정답 보기</summary><div><pre>{s.lab.solution}</pre></div></details>}
      {s.pitfalls.length > 0 && <div className="oops"><b>자주 하는 실수</b><ul>{s.pitfalls.map((p, i) => <li key={i}>{p}</li>)}</ul></div>}
      <label className="donebox">
        <input type="checkbox" checked={!!done[s.id]} onChange={(e) => mark(String(s.id), e.target.checked)} /> {s.id}단계 완료
      </label>
    </section>
  );

  return (
    <div>
      <header className="band top">
        <h1>{wb.title}, 생각 따라 짜기</h1>
        <div className="prog"><b>{count}</b> / {total} 단계 완료
          <div className="bar"><i style={{ width: `${(count / total) * 100}%` }} /></div>
        </div>
      </header>
      <ProblemCard problem={wb.problem} memoPrompts={wb.memo_prompts} storeKey={`${slug}:memo`} />
      <nav className="steps">
        <a href="#problem">문제</a>
        {wb.steps.map((s) => <a key={s.id} href={`#s${s.id}`} className={done[s.id] ? "done" : ""}>{s.id}. {s.tab}</a>)}
      </nav>
      <main>
        {wb.steps.map(renderStep)}
        {wb.exercises.length > 0 && (
          <section className="band step" id="exercises">
            <h2>혼자 해보기</h2>
            <p>정답 없이 채점만 있어요. "무엇을 바꿔야 하지? 언제, 어디서?"를 먼저 적고 쳐 보세요.</p>
            {wb.exercises.map((ex, i) => (
              <div className="ex" key={i}>
                <h3>{ex.title}</h3>
                {ex.think.length > 0 && <div className="think"><ol>{ex.think.map((t, k) => <ThinkInput key={k} item={t} storeKey={`${slug}:ex${i}:t${k}`} />)}</ol></div>}
                {ex.hint && <details><summary>힌트</summary><div><p>{ex.hint}</p></div></details>}
                <LabEditor lab={ex.lab} storeKey={`${slug}:ex${i}`} onPass={() => mark("exercises")} />
              </div>
            ))}
          </section>
        )}
        {wb.notes.length > 0 && <section className="band"><p className="tip">해석 메모: {wb.notes.join(" ")}</p></section>}
      </main>
    </div>
  );
}
