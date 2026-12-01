"""연습장 검증: 정적 검사 + 실행 검사.

규칙 (설계 문서 '생성 파이프라인' 절)
- 단계 수 6~14, 단계 id 중복 없음
- blanks 에는 [[정답]] 이 하나 이상
- 시작 코드와 모범답안은 문법 오류가 없어야 함
- 모범답안은 모든 테스트를 통과해야 함
- 시작 코드는 크래시 없이 돌되, 테스트를 통과하면 안 됨 (아무것도 안 해도 통과하는 테스트 방지)
- 문제의 실행 예는 마지막 lab 단계의 모범답안으로 재현돼야 함
"""
import ast
import re
from dataclasses import dataclass

from .sandbox import RunResult, run_python
from .schemas import Lab, LabTest, Workbook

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


def passes(result: RunResult, test: LabTest, exact: bool) -> bool:
    if result.crashed:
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
        r = run_python(code, t.stdin, files)
        files = r.files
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


def verify(wb: Workbook) -> list[Failure]:
    fails: list[Failure] = []
    if not 6 <= len(wb.steps) <= 14:
        fails.append(Failure("workbook", "step_count", f"단계가 {len(wb.steps)}개 (6~14개 필요)"))
    ids = [s.id for s in wb.steps]
    if len(ids) != len(set(ids)):
        fails.append(Failure("workbook", "duplicate_id", f"단계 id 중복: {ids}"))

    last_solution = None
    for s in wb.steps:
        where = f"step {s.id}"
        if s.blanks is not None and not BLANK.search(s.blanks):
            fails.append(Failure(where, "blanks", "빈칸 표기 [[정답]] 이 없음"))
        if s.lab:
            fails += verify_lab(where, s.lab)
            if s.lab.solution:
                last_solution = s.lab.solution

    for i, ex in enumerate(wb.exercises, 1):
        fails += verify_lab(f"exercise {i}", ex.lab, need_solution=False)

    if last_solution:
        for k, ex in enumerate(wb.problem.examples, 1):
            r = run_python(last_solution, ex.input)
            want = [l for l in ex.output.splitlines() if l.strip()]
            if r.crashed or match_lines(r.lines, want) != len(want):
                fails.append(Failure("problem", "example_mismatch",
                                     f"실행 예 {k} 를 마지막 단계 정답으로 재현하지 못함. 실제 출력: {r.lines[:40]}"))
    return fails
