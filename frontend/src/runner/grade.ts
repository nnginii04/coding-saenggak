// 채점 규칙은 backend/app/verifier.py 의 match_lines / passes / same_value 와 같아야 한다.
import type { Lab, LabTest } from "../types";
import { runPython, type Files, type RunResult } from "./pyWorker";

export function matchLines(lines: string[], expect: string[]): number {
  let j = 0;
  for (const l of lines) if (j < expect.length && l.trimEnd() === expect[j]) j++;
  return j;
}

/** 키 순서와 상관없이 같은 JSON 인지 비교 (튜플은 이미 리스트로 넘어온다). */
function stable(x: unknown): string {
  if (Array.isArray(x)) return "[" + x.map(stable).join(",") + "]";
  if (x && typeof x === "object") {
    return "{" + Object.keys(x as object).sort().map((k) => JSON.stringify(k) + ":" + stable((x as Record<string, unknown>)[k])).join(",") + "}";
  }
  return JSON.stringify(x);
}
export const sameValue = (a: unknown, b: unknown) => stable(a) === stable(b);

export function parseValue(r: RunResult): { ok: boolean; value?: unknown } {
  if (r.value === undefined || r.value === null) return { ok: false };
  try { return { ok: true, value: JSON.parse(r.value) }; } catch { return { ok: false }; }
}

export function describeCall(t: LabTest): string {
  return `${t.call}(${t.args.map((a) => JSON.stringify(a)).join(", ")})`;
}

export function passes(r: RunResult, t: LabTest, exact: boolean): boolean {
  const crashed = r.timeout || (r.err !== null && !r.err.includes("NO_MORE_INPUT"));
  if (crashed) return false;
  if (t.call) {
    const v = parseValue(r);
    if (!v.ok || !sameValue(v.value, t.returns)) return false;
  }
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
    const result = await runPython(code, t.stdin, files, t.call ? { name: t.call, args: t.args } : null);
    files = result.files ?? {};
    const ok = passes(result, t, lab.exact);
    reports.push({ test: t, result, ok, hits: matchLines(result.out.map((l) => l.trimEnd()), t.expect) });
    if (!ok) break;
  }
  return reports;
}
