// 내 위치 찾기: 학습자 코드를 cumulative 단계 테스트에 차례로 돌려, 처음 통과하지 못하는 단계를 찾는다.
// backend/app/verifier.py 의 locate() 와 같은 규칙. 사다리 검증(앞 단계 정답은 다음 단계 테스트 실패,
// 뒤 단계 정답은 앞 단계 테스트 통과)을 거친 사다리라서 이 방식으로 위치를 판정할 수 있다.
import type { Ladder } from "../types";
import { gradeLab } from "./grade";

export interface LocateResult { stuckAt: number | null; passed: number[] }

export async function locate(code: string, ladder: Ladder): Promise<LocateResult> {
  const passed: number[] = [];
  for (const s of ladder.steps) {
    if (!s.lab || !s.lab.cumulative) continue;
    const reports = await gradeLab(code, s.lab);
    const ok = reports.length === s.lab.tests.length && reports.every((r) => r.ok);
    if (!ok) return { stuckAt: s.id, passed };
    passed.push(s.id);
  }
  return { stuckAt: null, passed };
}
