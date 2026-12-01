"""사다리(단계별 도움) JSON 스키마 (기준). frontend/src/types.ts 와 같은 모양을 유지한다."""
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field


class ThinkQ(BaseModel):
    """생각해보기 질문. 학습자가 먼저 적고 '비교'를 누르면 answer를 보여준다."""
    q: str
    answer: str
    keywords: list[str] = Field(default_factory=list, description="하나라도 포함되면 '맞았어요'")


class QuizOption(BaseModel):
    text: str
    correct: bool
    why: str


class Quiz(BaseModel):
    q: str
    options: list[QuizOption]


class LabTest(BaseModel):
    """두 가지 방식. 콘솔형: stdin 을 넣고 출력 줄(expect)을 본다.
    함수형(프로그래머스 같은 문제): 코드를 실행한 뒤 call(*args) 를 불러 반환값이 returns 와 같은지 본다."""
    stdin: str = ""
    expect: list[str] = Field(default_factory=list, description="출력에 이 순서대로 나타나야 하는 줄")
    call: Optional[str] = Field(None, description="함수형 테스트: 부를 함수 이름 (예: solution)")
    args: list[Any] = Field(default_factory=list, description="함수형 테스트: 인자 목록")
    returns: Any = Field(None, description="함수형 테스트: 기대 반환값 (JSON 으로 비교)")
    fresh: bool = Field(False, description="True면 가상 파일을 비우고 실행")
    label: Optional[str] = None


class Lab(BaseModel):
    task: str
    starter: str = Field(description="에러 없이 실행되는 시작 코드 (TODO + pass)")
    solution: Optional[str] = Field(None, description="모범답안 전체 코드. 검증과 '정답 보기'에만 사용")
    stdin: str = ""
    continue_from: Optional[int] = Field(None, description="'이전 단계 내 코드 가져오기' 대상 단계 id")
    exact: bool = Field(False, description="True면 출력 전체가 expect와 같아야 통과")
    cumulative: bool = Field(True, description="정답이 최종 프로그램으로 이어지면 True. 위치 찾기와 사다리 검사에 쓴다")
    tests: list[LabTest]


class Step(BaseModel):
    """한 칸. 학습자가 연 만큼만 보인다: think → hint → blanks → code."""
    id: int
    tab: str = Field(description="짧은 이름")
    summary: str = Field(description="'여기까지 알아요'를 고를 때 보이는 한 줄. 학습자가 할 줄 아는지 판단할 수 있게 구체적으로")
    goal: str
    heading: str
    intro: str = ""
    think: list[ThinkQ] = Field(default_factory=list)
    quiz: list[Quiz] = Field(default_factory=list)
    hint: Optional[str] = None
    blanks: Optional[str] = Field(None, description="코드 안의 [[정답]] 을 입력칸으로 바꾼다")
    code: Optional[str] = Field(None, description="이 단계에서 새로 생기는 코드 조각")
    lab: Optional[Lab] = None
    pitfalls: list[str] = Field(default_factory=list)


class Example(BaseModel):
    """콘솔형은 input/output, 함수형은 args/returns."""
    input: str = ""
    output: str = ""
    args: Optional[list[Any]] = None
    returns: Any = None


class Problem(BaseModel):
    kind: Literal["console", "function"] = "console"
    function: Optional[str] = Field(None, description="함수형 문제의 함수 이름 (예: solution)")
    statement: str
    requirements: list[str]
    examples: list[Example] = Field(default_factory=list)
    extra: Optional[str] = None


class Exercise(BaseModel):
    title: str
    think: list[ThinkQ] = Field(default_factory=list)
    hint: Optional[str] = None
    lab: Lab


class Ladder(BaseModel):
    title: str
    language: Literal["python"] = "python"
    problem: Problem
    memo_prompts: list[str] = Field(default_factory=list)
    steps: list[Step]
    exercises: list[Exercise] = Field(default_factory=list)
    notes: list[str] = Field(default_factory=list, description="문제가 모호해서 해석한 부분")


class CreateRequest(BaseModel):
    problem: str = Field(max_length=6000)
    code: Optional[str] = Field(None, max_length=8000, description="학습자가 지금까지 짠 코드")
    level: Literal["beginner", "intermediate"] = "beginner"
