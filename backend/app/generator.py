"""Claude 호출 + 생성-검증-고침 루프."""
import os
from typing import Callable, Optional

from .prompts import SYSTEM, design_prompt, fix_prompt
from .schemas import Ladder
from .verifier import Failure, verify

MODEL = os.environ.get("CLAUDE_MODEL", "claude-sonnet-5-5")
MAX_ATTEMPTS = 3

SUBMIT_TOOL = {
    "name": "submit_ladder",
    "description": "완성한 사다리를 제출한다.",
    "input_schema": Ladder.model_json_schema(),
}


class ClaudeDesigner:
    """실제 Claude API 를 쓰는 설계자. 테스트에서는 같은 메서드를 가진 가짜로 바꿔 끼운다."""

    def __init__(self, client=None):
        if client is None:
            import anthropic  # 지연 import: 테스트는 anthropic 없이 돈다
            client = anthropic.Anthropic()  # ANTHROPIC_API_KEY 환경변수 사용
        self.client = client

    def _call(self, user: str) -> Ladder:
        msg = self.client.messages.create(
            model=MODEL,
            max_tokens=16000,
            system=SYSTEM,
            tools=[SUBMIT_TOOL],
            tool_choice={"type": "tool", "name": "submit_ladder"},
            messages=[{"role": "user", "content": user}],
        )
        block = next(b for b in msg.content if b.type == "tool_use")
        return Ladder.model_validate(block.input)

    def design(self, problem: str, level: str, code: Optional[str]) -> Ladder:
        return self._call(design_prompt(problem, level, code))

    def fix(self, wb: Ladder, failures: list[Failure]) -> Ladder:
        return self._call(fix_prompt(wb.model_dump_json(indent=1), [str(f) for f in failures]))


def create_ladder(
    designer,
    problem: str,
    level: str = "beginner",
    code: Optional[str] = None,
    on_status: Callable[[str, int], None] = lambda status, attempt: None,
) -> tuple[Ladder, list[Failure]]:
    """설계 → 검증 → (실패 시) 고침을 최대 MAX_ATTEMPTS 번. 마지막 사다리와 남은 실패 목록을 돌려준다."""
    on_status("designing", 1)
    wb = designer.design(problem, level, code)
    failures: list[Failure] = []
    for attempt in range(1, MAX_ATTEMPTS + 1):
        on_status("verifying", attempt)
        failures = verify(wb)
        if not failures:
            return wb, []
        if attempt == MAX_ATTEMPTS:
            break
        on_status("fixing", attempt + 1)
        wb = designer.fix(wb, failures)
    return wb, failures
