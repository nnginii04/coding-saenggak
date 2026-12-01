import { useState } from "react";
import { api } from "../api";
import type { JobStatus } from "../types";

const STATUS_TEXT: Record<JobStatus["status"], string> = {
  queued: "대기 중",
  designing: "풀이를 생각의 순서대로 쪼개는 중",
  verifying: "단계마다 정답을 실제로 실행해서 확인하는 중",
  fixing: "확인에 실패한 단계를 고치는 중",
  done: "다 됐어요!",
  failed: "사다리를 만들지 못했어요",
};

export function AskPage() {
  const [problem, setProblem] = useState("");
  const [code, setCode] = useState("");
  const [level, setLevel] = useState("beginner");
  const [job, setJob] = useState<JobStatus | null>(null);
  const [error, setError] = useState("");

  const submit = async () => {
    setError(""); setJob({ status: "queued", attempt: 0 });
    try {
      const { job_id } = await api.create(problem, code, level);
      const poll = async () => {
        const s = await api.job(job_id);
        setJob(s);
        if (s.status === "done" && s.slug) location.hash = `#/l/${s.slug}`;
        else if (s.status !== "failed") setTimeout(poll, 1500);
      };
      poll();
    } catch (e) { setError(String(e)); setJob(null); }
  };

  const running = job !== null && job.status !== "failed";
  return (
    <main className="band create">
      <h1>코딩생각</h1>
      <p className="lead">혼자 충분히 고민했는데도 안 풀리는 문제가 있나요? 문제를 넣으면 풀이를 생각의 순서대로 쪼개서, 막힌 곳부터 한 칸씩 도와 드려요. 정답을 한 번에 보여주지 않아요.</p>
      <label className="lbl" htmlFor="problem">막힌 문제</label>
      <textarea id="problem" rows={10} value={problem} onChange={(e) => setProblem(e.target.value)} placeholder="문제 설명, 제한사항, 입출력 예를 그대로 붙여넣어 주세요. 프로그래머스처럼 solution 함수를 만드는 문제도 돼요." />
      <label className="lbl" htmlFor="code">지금까지 짠 코드 (선택)</label>
      <textarea id="code" rows={8} spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} placeholder="# 넣으면 내 코드 구조를 살려서 단계를 만들고, 어디서 막혔는지도 찾아 줘요" />
      <div className="row">
        <label>나는{" "}
          <select value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="beginner">처음 배우는 중이에요</option>
            <option value="intermediate">기초 문법은 알아요</option>
          </select>
        </label>
      </div>
      <div className="row">
        <button className="btn main" type="button" disabled={!problem.trim() || running} onClick={submit}>도움 받기</button>
        <a className="btn" href="#/demo">예제: 성적 관리 (입력·출력형)</a>
        <a className="btn" href="#/demo-fn">예제: 글자 이어 붙이기 (함수형)</a>
      </div>
      {job && <p className="status">{STATUS_TEXT[job.status]}{job.attempt > 1 ? ` (${job.attempt}번째 시도)` : ""}</p>}
      {job?.status === "failed" && <ul className="err">{job.errors?.map((e, i) => <li key={i}>{e}</li>)}</ul>}
      {error && <p className="err">{error}</p>}
    </main>
  );
}
