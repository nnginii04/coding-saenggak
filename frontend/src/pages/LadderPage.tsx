import { useState } from "react";
import type { Ladder } from "../types";
import { ProblemCard } from "../components/ProblemCard";
import { StepCard } from "../components/StepCard";
import { locate } from "../runner/locate";
import { load, save } from "../storage";

interface Props { ladder: Ladder; slug: string; learnerCode?: string | null }

export function LadderPage({ ladder, slug, learnerCode }: Props) {
  const steps = ladder.steps;
  const knownKey = `${slug}:known`, openKey = `${slug}:open`, codeKey = `${slug}:mycode`;
  const [known, setKnownState] = useState<number>(() => load(knownKey, 0)); // 이 id 까지는 안다
  const [opened, setOpenedState] = useState<number[]>(() => load(openKey, []));
  const [myCode, setMyCode] = useState<string>(() => load(codeKey, learnerCode ?? ""));
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState("");

  const current = steps.find((s) => s.id > known)?.id ?? null; // 여기서부터
  const setOpened = (ids: number[]) => { setOpenedState(ids); save(openKey, ids); };
  const setKnown = (id: number) => {
    setKnownState(id); save(knownKey, id);
    const next = steps.find((s) => s.id > id);
    if (next) {
      setOpened([...new Set([...opened, next.id])]);
      setTimeout(() => document.getElementById(`s${next.id}`)?.scrollIntoView({ behavior: "smooth" }), 50);
    }
  };
  const toggle = (id: number) => setOpened(opened.includes(id) ? opened.filter((x) => x !== id) : [...opened, id]);

  const findMe = async () => {
    setLocating(true); setMessage("내 코드를 단계별 테스트에 돌려 보는 중… 처음엔 몇 초 걸려요");
    try {
      const r = await locate(myCode, ladder);
      if (r.stuckAt === null) {
        setMessage("모든 단계를 통과했어요! 마지막으로 문제의 실행 예와 출력이 같은지 확인해 보세요.");
        setKnown(steps.at(-1)!.id);
      } else {
        const before = steps.filter((s) => s.id < r.stuckAt!).at(-1)?.id ?? 0;
        const stuck = steps.find((s) => s.id === r.stuckAt)!;
        setMessage(r.passed.length
          ? `${r.passed.join(", ")}단계는 잘 해냈어요. ${stuck.id}단계 "${stuck.tab}"부터 이어서 가 볼게요.`
          : `${stuck.id}단계 "${stuck.tab}"부터 같이 가 볼게요.`);
        setKnown(before);
      }
    } catch {
      setMessage("실행기를 불러오지 못했어요. 아래 목록에서 직접 골라 주세요.");
    }
    setLocating(false);
  };

  return (
    <div>
      <header className="band top">
        <h1>{ladder.title}</h1>
        <p className="lead">막힌 곳부터 한 칸씩. 이미 아는 단계는 건너뛰고, 도움은 필요한 만큼만 열어요.</p>
      </header>

      <ProblemCard problem={ladder.problem} memoPrompts={ladder.memo_prompts} storeKey={`${slug}:memo`} />

      <section className="band where">
        <h2>어디까지 알았어요?</h2>
        <div className="wheregrid">
          <ol className="ladder">
            {steps.map((s) => (
              <li key={s.id} className={s.id <= known ? "known" : s.id === current ? "current" : ""}>
                <span className="num">{s.id}</span>
                <span className="t"><b>{s.tab}</b><small>{s.summary}</small></span>
                <button type="button" className="btn" onClick={() => setKnown(s.id)}>여기까지 알아요</button>
              </li>
            ))}
            <li className="reset"><button type="button" className="btn" onClick={() => setKnown(0)}>처음부터 볼게요</button></li>
          </ol>
          <div className="locate">
            <b>내 코드로 위치 찾기</b>
            <p className="tip">지금까지 짠 코드를 넣으면 단계별 테스트를 돌려서 어디서 막혔는지 찾아 줘요.</p>
            <textarea className="in" rows={10} spellCheck={false} value={myCode} placeholder="# 내 코드를 붙여넣어 주세요" onChange={(e) => { setMyCode(e.target.value); save(codeKey, e.target.value); }} />
            <button type="button" className="btn main" disabled={!myCode.trim() || locating} onClick={findMe}>위치 찾기</button>
            {message && <p className="status" aria-live="polite">{message}</p>}
          </div>
        </div>
      </section>

      <main>
        {steps.map((s) => (
          <StepCard
            key={s.id}
            step={s}
            slug={slug}
            status={s.id <= known ? "known" : s.id === current ? "current" : "later"}
            open={opened.includes(s.id) || s.id === current}
            myCode={myCode || undefined}
            onToggle={() => toggle(s.id)}
            onPass={() => setKnown(Math.max(known, s.id))}
          />
        ))}
        {ladder.notes.length > 0 && <section className="band"><p className="tip">해석 메모: {ladder.notes.join(" ")}</p></section>}
      </main>
    </div>
  );
}
