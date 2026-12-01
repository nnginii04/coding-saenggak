import json
from pathlib import Path

from app.generator import create_ladder
from app.sandbox import run_python
from app.schemas import Ladder
from app.verifier import locate, verify

EXAMPLE = Path(__file__).resolve().parents[2] / "examples" / "grade-manager.json"


def load_example() -> Ladder:
    return Ladder.model_validate(json.loads(EXAMPLE.read_text(encoding="utf-8")))


def test_example_passes_verification():
    assert verify(load_example()) == []


def test_wrong_solution_is_caught():
    wb = load_example()
    step = next(s for s in wb.steps if s.id == 7)
    step.lab.solution = step.lab.solution.replace("round(sum(scores) / len(scores), 1)", "sum(scores) // len(scores)")
    kinds = {(f.where, f.kind) for f in verify(wb)}
    assert ("step 7", "solution_fails") in kinds


def test_trivial_test_is_caught():
    wb = load_example()
    step = next(s for s in wb.steps if s.id == 4)
    step.lab.tests[0].expect = ["1. 추가"]  # 시작 코드도 메뉴는 출력하므로 통과해 버림
    kinds = {(f.where, f.kind) for f in verify(wb)}
    assert ("step 4", "trivial_test") in kinds


def test_sandbox_timeout():
    r = run_python("while True:\n    pass\n", timeout=1)
    assert r.timeout


def test_sandbox_keeps_files_between_runs():
    code = "import os\nprint(open('a.txt').read() if os.path.exists('a.txt') else 'none')\nopen('a.txt','w').write('saved')\n"
    first = run_python(code)
    second = run_python(code, files=first.files)
    assert first.lines == ["none"] and second.lines == ["saved"]


class FakeDesigner:
    """첫 설계는 틀린 정답을 내고, 고침 요청을 받으면 올바른 사다리를 낸다."""

    def __init__(self):
        self.fix_calls = 0

    def design(self, problem, level, code):
        wb = load_example()
        wb.steps[4].lab.solution = "print('틀림')\n"
        return wb

    def fix(self, wb, failures):
        self.fix_calls += 1
        assert any("step 5" in str(f) for f in failures)
        return load_example()


def test_pipeline_fixes_failures():
    d = FakeDesigner()
    statuses = []
    wb, failures = create_ladder(d, "문제", on_status=lambda s, a: statuses.append(s))
    assert failures == [] and d.fix_calls == 1
    assert statuses == ["designing", "verifying", "fixing", "verifying"]


def test_not_discriminating_test_is_caught():
    """앞 단계 정답으로도 통과하는 테스트는 위치를 못 찾으므로 잡아야 한다."""
    wb = load_example()
    step = next(s for s in wb.steps if s.id == 5)
    step.lab.starter = "pass\n"               # 시작 코드 검사와 겹치지 않게
    step.lab.tests[0].expect = ["민수 추가"]  # 4단계 정답도 출력하는 줄
    kinds = {(f.where, f.kind) for f in verify(wb)}
    assert ("step 5", "not_discriminating") in kinds


def step_solution(wb, sid):
    return next(s for s in wb.steps if s.id == sid).lab.solution


def test_locate_finds_stuck_step():
    wb = load_example()
    assert locate(wb, "") == 3                       # 아무것도 없으면 뼈대부터
    assert locate(wb, step_solution(wb, 5)) == 6     # 전체 보기까지 했으면 점수순에서 막힘
    assert locate(wb, step_solution(wb, 7)) == 9     # 8단계(실행 예 비교)는 7단계 정답으로 통과
    assert locate(wb, step_solution(wb, 9)) is None  # 다 했음


def test_regression_on_placeholder_output_is_caught():
    """임시 문구를 확인하는 앞 단계 테스트는 뒤 단계 정답이 통과하지 못한다."""
    wb = load_example()
    step3 = next(s for s in wb.steps if s.id == 3)
    step3.lab.tests[0].stdin = "2\n5"
    step3.lab.tests[0].expect = ["(전체 보기 자리)", "종료합니다"]
    kinds = {(f.where, f.kind) for f in verify(wb)}
    assert ("step 5", "regression") in kinds


# ---------- 함수형(프로그래머스) 문제 ----------
PICK = Path(__file__).resolve().parents[2] / "examples" / "pick-letters.json"


def load_pick() -> Ladder:
    return Ladder.model_validate(json.loads(PICK.read_text(encoding="utf-8")))


def test_function_example_passes_verification():
    assert verify(load_pick()) == []


def test_function_wrong_return_is_caught():
    wb = load_pick()
    step = next(s for s in wb.steps if s.id == 4)
    step.lab.solution = step.lab.solution.replace("answer += my_string[i]", "answer = my_string[i]")
    kinds = {(f.where, f.kind) for f in verify(wb)}
    assert ("step 4", "solution_fails") in kinds


def test_function_locate():
    wb = load_pick()
    skeleton = next(s for s in wb.steps if s.id == 3).lab.solution
    final = next(s for s in wb.steps if s.id == 4).lab.solution
    assert locate(wb, "") == 3
    assert locate(wb, skeleton) == 4
    assert locate(wb, final) is None


def test_sandbox_call_returns_value_and_keeps_prints():
    r = run_python("def f(a, b):\n    print('hi')\n    return [a, b]\n", call=("f", [1, "x"]))
    assert r.has_value and r.value == [1, "x"] and r.lines == ["hi"]


def test_sandbox_call_missing_function():
    r = run_python("x = 1\n", call=("solution", []))
    assert r.crashed and not r.has_value
