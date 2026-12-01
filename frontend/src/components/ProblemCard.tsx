import { useState } from "react";
import type { Problem } from "../types";
import { load, save } from "../storage";

/** 맨 위: 문제 전체 + "생각할 시간" 메모. 코드보다 먼저 문제를 끝까지 읽게 한다. */
export function ProblemCard({ problem, memoPrompts, storeKey }: { problem: Problem; memoPrompts: string[]; storeKey: string }) {
  const [memo, setMemo] = useState(() => load(storeKey, ""));
  return (
    <section className="band prob" id="problem">
      <h2>문제</h2>
      <p>{problem.statement}</p>
      <ul className="req">{problem.requirements.map((r, i) => <li key={i}>{r}</li>)}</ul>
      {problem.extra && <div className="extra"><b>추가 도전</b> {problem.extra}</div>}
      {problem.kind === "function" ? (
        <div className="scroll">
          <table>
            <thead><tr><th>입력 (인자)</th><th>{problem.function ?? "solution"} 반환값</th></tr></thead>
            <tbody>
              {problem.examples.map((ex, i) => (
                <tr key={i}>
                  <td><code>{(ex.args ?? []).map((a) => JSON.stringify(a)).join(", ")}</code></td>
                  <td><code>{JSON.stringify(ex.returns)}</code></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : problem.examples.map((ex, i) => (
        <div className="runex" key={i}>
          <div><span className="lbl">입력</span><pre>{ex.input}</pre></div>
          <div><span className="lbl">출력</span><pre>{ex.output}</pre></div>
        </div>
      ))}
      {memoPrompts.length > 0 && <div className="memo">
        <b>생각할 시간: 코드를 쓰기 전에 적어 보세요</b>
        <ol>{memoPrompts.map((p, i) => <li key={i}>{p}</li>)}</ol>
        <textarea value={memo} placeholder="자유롭게 적어 보세요. 이 브라우저에 자동 저장돼요." onChange={(e) => { setMemo(e.target.value); save(storeKey, e.target.value); }} />
      </div>}
    </section>
  );
}
