import { useState } from "react";
import { api } from "../api";
import type { JobStatus } from "../types";

const STATUS_TEXT: Record<JobStatus["status"], string> = {
  queued: "대기 중",
  designing: "문제를 분석하고 단계를 설계하는 중",
  verifying: "모범답안을 실제로 실행해서 검증하는 중",
  fixing: "검증에 실패한 부분을 고치는 중",
  done: "완성!",
  failed: "만들지 못했어요",
};

export function CreatePage() {
  const [problem, setProblem] = useState("");
  const [level, setLevel] = useState("beginner");
  const [extra, setExtra] = useState("");
  const [job, setJob] = useState<JobStatus | null>(null);
  const [error, setError] = useState("");

  const submit = async () => {
    setError(""); setJob({ status: "queued", attempt: 0 });
    try {
      const { job_id } = await api.create(problem, level, extra);
      const poll = async () => {
        const s = await api.job(job_id);
        setJob(s);
        if (s.status === "done" && s.slug) location.hash = `#/w/${s.slug}`;
        else if (s.status !== "failed") setTimeout(poll, 1500);
      };
      poll();
    } catch (e) { setError(String(e)); setJob(null); }
  };

  const running = job !== null && job.status !== "failed";
  return (
    <main className="band create">
      <h1>생각연습장</h1>
      <p className="lead">코딩 문제를 넣으면, 생각하는 순서를 따라 직접 쳐 보며 푸는 단계별 연습장을 만들어 드려요. 모든 정답은 실제로 실행해서 검증해요.</p>
      <label className="lbl" htmlFor="problem">문제</label>
      <textarea id="problem" rows={12} value={problem} onChange={(e) => setProblem(e.target.value)} placeholder="문제 설명, 입력 예, 출력 예를 그대로 붙여넣어 주세요." />
      <div className="row">
        <label>난이도{" "}
          <select value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="beginner">처음 배우는 사람</option>
            <option value="intermediate">기초 문법은 아는 사람</option>
          </select>
        </label>
        <input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="추가 요구 (예: 다시 실행해도 데이터 유지)" />
      </div>
      <button className="btn main" type="button" disabled={!problem.trim() || running} onClick={submit}>연습장 만들기</button>
      <a className="btn" href="#/demo">예제 연습장 보기</a>
      {job && <p className="status">{STATUS_TEXT[job.status]}{job.attempt > 1 ? ` (${job.attempt}번째 시도)` : ""}</p>}
      {job?.status === "failed" && <ul className="err">{job.errors?.map((e, i) => <li key={i}>{e}</li>)}</ul>}
      {error && <p className="err">{error}</p>}
    </main>
  );
}
