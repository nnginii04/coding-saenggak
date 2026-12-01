// 채점 규칙은 backend/app/verifier.py 의 match_lines / passes 와 같아야 한다.
import type { Lab, LabTest } from "../types";
import { runPython, type Files, type RunResult } from "./pyWorker";

export function matchLines(lines: string[], expect: string[]): number {
  let j = 0;
  for (const l of lines) if (j < expect.length && l.trimEnd() === expect[j]) j++;
  return j;
}

export function passes(r: RunResult, t: LabTest, exact: boolean): boolean {
  const crashed = r.timeout || (r.err !== null && !r.err.includes("NO_MORE_INPUT"));
  if (crashed) return false;
  const lines = r.out.map((l) => l.trimEnd());
  if (matchLines(lines, t.expect) !== t.expect.length) return false;
  if (exact && lines.join("\n").trim() !== t.expect.join("\n")) return false;
  return true;
}

export interface TestReport { test: LabTest; result: RunResult; ok: boolean; hits: number }

/** 테스트를 차례로 실행. 하나라도 실패하면 거기서 멈춘다. fresh 가 아니면 이전 실행의 파일을 이어받는다. */
export async function gradeLab(code: string, lab: Lab): Promise<TestReport[]> {
  const reports: TestReport[] = [];
  let files: Files = {};
  for (const [i, t] of lab.tests.entries()) {
    if (t.fresh || i === 0) files = {};
    const result = await runPython(code, t.stdin, files);
    files = result.files ?? {};
    const ok = passes(result, t, lab.exact);
    reports.push({ test: t, result, ok, hits: matchLines(result.out.map((l) => l.trimEnd()), t.expect) });
    if (!ok) break;
  }
  return reports;
}
