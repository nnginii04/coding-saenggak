"""모범답안 검증용 Python 실행기.

별도 프로세스 + 시간 제한 + 임시 폴더에서 실행한다. input()은 미리 준 줄을 차례로 돌려주고,
줄이 떨어지면 EOFError('NO_MORE_INPUT')를 낸다 (브라우저 실행기와 같은 규칙).

주의: 이것만으로는 완전한 격리가 아니다. 배포할 때는 네트워크가 막힌 Docker 컨테이너 안에서 돌린다.
"""
import json
import os
import subprocess
import sys
import tempfile
from dataclasses import dataclass, field

RUNNER = r'''
import builtins, json
_lines = json.load(open("__stdin__.json", encoding="utf-8"))
_it = iter(_lines)
def _inp(prompt=""):
    if prompt:
        print(prompt, end="")
    try:
        return next(_it)
    except StopIteration:
        raise EOFError("NO_MORE_INPUT")
builtins.input = _inp
_code = open("__code__.py", encoding="utf-8").read()
exec(compile(_code, "<exec>", "exec"), {"__name__": "__main__"})
'''
INTERNAL = {"__stdin__.json", "__code__.py", "__runner__.py"}


@dataclass
class RunResult:
    lines: list[str]
    error: str | None = None
    files: dict[str, str] = field(default_factory=dict)
    timeout: bool = False

    @property
    def crashed(self) -> bool:
        """입력이 떨어져서 멈춘 것은 실패로 보지 않는다."""
        return self.timeout or (self.error is not None and "NO_MORE_INPUT" not in self.error)


def run_python(code: str, stdin: str = "", files: dict[str, str] | None = None, timeout: float = 5.0) -> RunResult:
    lines = stdin.replace("\r", "").split("\n") if stdin else []
    with tempfile.TemporaryDirectory() as d:
        for name, content in (files or {}).items():
            with open(os.path.join(d, name), "w", encoding="utf-8") as f:
                f.write(content)
        with open(os.path.join(d, "__stdin__.json"), "w", encoding="utf-8") as f:
            json.dump(lines, f, ensure_ascii=False)
        with open(os.path.join(d, "__code__.py"), "w", encoding="utf-8") as f:
            f.write(code)
        with open(os.path.join(d, "__runner__.py"), "w", encoding="utf-8") as f:
            f.write(RUNNER)
        env = {"PYTHONIOENCODING": "utf-8", "PATH": os.environ.get("PATH", "")}
        try:
            p = subprocess.run(
                [sys.executable, "-I", "__runner__.py"],
                cwd=d, capture_output=True, text=True, encoding="utf-8", timeout=timeout, env=env,
            )
        except subprocess.TimeoutExpired as e:
            out = (e.stdout or b"").decode("utf-8", "replace") if isinstance(e.stdout, bytes) else (e.stdout or "")
            return RunResult(lines=out.splitlines(), error="timeout", files=files or {}, timeout=True)
        new_files = {}
        for name in os.listdir(d):
            path = os.path.join(d, name)
            if name in INTERNAL or not os.path.isfile(path):
                continue
            try:
                with open(path, encoding="utf-8") as f:
                    new_files[name] = f.read()
            except UnicodeDecodeError:
                pass
        err = None
        if p.returncode != 0:
            tail = [l for l in p.stderr.strip().splitlines() if l.strip()]
            err = tail[-1] if tail else f"exit {p.returncode}"
        return RunResult(lines=[l.rstrip() for l in p.stdout.splitlines()], error=err, files=new_files)
