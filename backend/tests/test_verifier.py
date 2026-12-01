import json
from pathlib import Path

from app.generator import create_workbook
from app.sandbox import run_python
from app.schemas import Workbook
from app.verifier import verify

EXAMPLE = Path(__file__).resolve().parents[2] / "examples" / "grade-manager.json"


def load_example() -> Workbook:
    return Workbook.model_validate(json.loads(EXAMPLE.read_text(encoding="utf-8")))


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
    """첫 설계는 틀린 정답을 내고, 고침 요청을 받으면 올바른 연습장을 낸다."""

    def __init__(self):
        self.fix_calls = 0

    def design(self, problem, level, extra):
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
    wb, failures = create_workbook(d, "문제", on_status=lambda s, a: statuses.append(s))
    assert failures == [] and d.fix_calls == 1
    assert statuses == ["designing", "verifying", "fixing", "verifying"]
