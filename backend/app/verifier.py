"""사다리 검증: 정적 검사 + 실행 검사.

규칙 (설계 문서 '생성 파이프라인' 절)
- 단계 수 4~14 (짧은 문제를 억지로 늘리지 않음), 단계 id 중복 없음, 단계마다 summary
- blanks 에는 [[정답]] 이 하나 이상
- 시작 코드와 모범답안은 문법 오류가 없어야 함
- 모범답안은 모든 테스트를 통과해야 함
- 시작 코드는 크래시 없이 돌되, 테스트를 통과하면 안 됨 (아무것도 안 해도 통과하는 테스트 방지)
- 사다리 검사: 바로 앞 단계(cumulative)의 정답은 이번 단계 테스트를 통과하면 안 됨.
  그래야 단계별 테스트만으로 학습자 코드가 어디서 막혔는지 찾을 수 있다.
  (앞 단계와 정답이 같은 '복습' 단계는 예외)
- 누적 검사: 각 단계 정답은 앞선 모든 cumulative 단계의 테스트도 계속 통과해야 함.
  '(추가 기능 자리)' 같은 임시 문구를 테스트하면 뒤 단계에서 떨어져 위치 찾기가 틀리게 된다.
- 문제의 실행 예는 마지막 lab 단계의 모범답안으로 재현돼야 함
"""
import ast
import json
import re
from dataclasses import dataclass

from .sandbox import RunResult, run_python
from .schemas import Ladder, Lab, LabTest

BLANK = re.compile(r"\[\[(.+?)\]\]")


@dataclass
class Failure:
    where: str          # "step 5", "exercise 1", "problem"
    kind: str           # "syntax", "solution_fails", "trivial_test", ...
    message: str

    def __str__(self) -> str:
        return f"[{self.where}] {self.kind}: {self.message}"


def match_lines(lines: list[str], expect: list[str]) -> int:
    """expect 를 순서대로 몇 줄까지 찾았는지 (부분열 매칭)."""
    j = 0
    for line in lines:
        if j < len(expect) and line.rstrip() == expect[j]:
            j += 1
    return j


def same_value(a, b) -> bool:
    """JSON 으로 왕복시켜 비교 (튜플과 리스트를 같게 본다)."""
    norm = lambda x: json.loads(json.dumps(x, ensure_ascii=False, default=repr))
    return norm(a) == norm(b)


def describe_call(t: LabTest) -> str:
    args = ", ".join(json.dumps(a, ensure_ascii=False) for a in t.args)
    return f"{t.call}({args})"


def passes(result: RunResult, test: LabTest, exact: bool) -> bool:
    if result.crashed:
        return False
    if test.call is not None and not (result.has_value and same_value(result.value, test.returns)):
        return False
    if match_lines(result.lines, test.expect) != len(test.expect):
        return False
    if exact and "\n".join(result.lines).strip() != "\n".join(test.expect):
        return False
    return True


def run_tests(code: str, lab: Lab) -> tuple[bool, str]:
    """모든 테스트를 차례로 실행. fresh 가 아니면 이전 실행의 파일을 이어받는다(재실행 검사)."""
    files: dict[str, str] = {}
    for i, t in enumerate(lab.tests):
        if t.fresh or i == 0:
            files = {}
        r = run_python(code, t.stdin, files, call=(t.call, t.args) if t.call else None)
        files = r.files
        if not passes(r, t, lab.exact) and t.call is not None:
            got = json.dumps(r.value, ensure_ascii=False) if r.has_value else "(반환값 없음)"
            detail = f"테스트 {i + 1}: {describe_call(t)} 의 기대값 {json.dumps(t.returns, ensure_ascii=False)}, 실제 {got}"
            if r.error:
                detail += f", 에러: {r.error}"
            return False, detail
        if not passes(r, t, lab.exact):
            hit = match_lines(r.lines, t.expect)
            missing = t.expect[hit] if hit < len(t.expect) else "(출력 전체 불일치)"
            detail = f"테스트 {i + 1} 입력 {t.stdin!r} 에서 '{missing}' 줄을 찾지 못함"
            if r.error:
                detail += f", 에러: {r.error}"
            detail += f". 실제 출력: {r.lines[:40]}"
            return False, detail
    return True, ""


def _syntax(code: str) -> str | None:
    try:
        ast.parse(code)
        return None
    except SyntaxError as e:
        return f"{e.msg} (line {e.lineno})"


def verify_lab(where: str, lab: Lab, need_solution: bool = True) -> list[Failure]:
    out: list[Failure] = []
    if not lab.tests:
        return [Failure(where, "no_tests", "lab 에 테스트가 없음")]
    if err := _syntax(lab.starter):
        out.append(Failure(where, "syntax", f"starter: {err}"))
    if lab.solution is None:
        if need_solution:
            out.append(Failure(where, "no_solution", "모범답안이 없음"))
        return out
    if err := _syntax(lab.solution):
        out.append(Failure(where, "syntax", f"solution: {err}"))
        return out
    ok, detail = run_tests(lab.solution, lab)
    if not ok:
        out.append(Failure(where, "solution_fails", detail))
    starter_run = run_python(lab.starter, lab.tests[0].stdin)
    if starter_run.crashed and starter_run.timeout:
        out.append(Failure(where, "starter_hangs", "시작 코드가 시간 안에 끝나지 않음"))
    elif run_tests(lab.starter, lab)[0]:
        out.append(Failure(where, "trivial_test", "시작 코드만으로 테스트가 통과됨"))
    return out


def verify(wb: Ladder) -> list[Failure]:
    fails: list[Failure] = []
    if not 4 <= len(wb.steps) <= 14:
        fails.append(Failure("ladder", "step_count", f"단계가 {len(wb.steps)}개 (4~14개 필요)"))
    if wb.problem.kind == "function" and not wb.problem.function:
        fails.append(Failure("problem", "function_name", "함수형 문제인데 함수 이름이 없음"))
    ids = [s.id for s in wb.steps]
    if len(ids) != len(set(ids)):
        fails.append(Failure("ladder", "duplicate_id", f"단계 id 중복: {ids}"))

    last_solution = None
    prev_cumulative = None  # 바로 앞 cumulative 단계의 정답
    earlier: list[tuple[int, Lab]] = []  # 앞선 cumulative 단계들
    for s in wb.steps:
        where = f"step {s.id}"
        if not s.summary.strip():
            fails.append(Failure(where, "summary", "한 줄 요약이 비어 있음"))
        if s.blanks is not None and not BLANK.search(s.blanks):
            fails.append(Failure(where, "blanks", "빈칸 표기 [[정답]] 이 없음"))
        if s.lab:
            lab_fails = verify_lab(where, s.lab)
            fails += lab_fails
            if s.lab.solution and s.lab.cumulative:
                last_solution = s.lab.solution
                if prev_cumulative and prev_cumulative != s.lab.solution and not lab_fails:
                    if run_tests(prev_cumulative, s.lab)[0]:
                        fails.append(Failure(where, "not_discriminating",
                                             "앞 단계 정답만으로도 이 단계 테스트가 통과됨. 이 단계에서 새로 생긴 동작을 확인하는 줄을 expect 에 넣어야 함"))
                if not lab_fails:
                    for eid, elab in earlier:
                        if not run_tests(s.lab.solution, elab)[0]:
                            fails.append(Failure(where, "regression",
                                                 f"이 단계 정답이 {eid}단계 테스트를 통과하지 못함. "
                                                 f"{eid}단계 테스트가 뒤에서 사라지는 임시 출력을 확인하고 있는지 볼 것"))
                prev_cumulative = s.lab.solution
                earlier.append((s.id, s.lab))

    for i, ex in enumerate(wb.exercises, 1):
        fails += verify_lab(f"exercise {i}", ex.lab, need_solution=False)

    if last_solution:
        for k, ex in enumerate(wb.problem.examples, 1):
            if wb.problem.kind == "function" and ex.args is not None:
                r = run_python(last_solution, call=(wb.problem.function or "solution", ex.args))
                if r.crashed or not r.has_value or not same_value(r.value, ex.returns):
                    got = json.dumps(r.value, ensure_ascii=False) if r.has_value else r.error
                    fails.append(Failure("problem", "example_mismatch",
                                         f"입출력 예 {k} 를 마지막 단계 정답으로 재현하지 못함. 기대 {ex.returns!r}, 실제 {got}"))
                continue
            r = run_python(last_solution, ex.input)
            want = [l for l in ex.output.splitlines() if l.strip()]
            if r.crashed or match_lines(r.lines, want) != len(want):
                fails.append(Failure("problem", "example_mismatch",
                                     f"실행 예 {k} 를 마지막 단계 정답으로 재현하지 못함. 실제 출력: {r.lines[:40]}"))
    return fails


def locate(ladder: Ladder, learner_code: str) -> int | None:
    """학습자 코드가 처음으로 통과하지 못하는 cumulative 단계 id. 다 통과하면 None.
    프론트엔드 runner/locate.ts 와 같은 규칙 (그쪽은 브라우저 Pyodide 로 실행)."""
    for s in ladder.steps:
        if s.lab and s.lab.cumulative:
            if not run_tests(learner_code, s.lab)[0]:
                return s.id
    return None
