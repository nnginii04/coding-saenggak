"""연습장 JSON 스키마 (기준). frontend/src/types.ts 와 같은 모양을 유지한다."""
from typing import Literal, Optional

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
    stdin: str = ""
    expect: list[str] = Field(description="출력에 이 순서대로 나타나야 하는 줄")
    fresh: bool = Field(False, description="True면 가상 파일을 비우고 실행")
    label: Optional[str] = None


class Lab(BaseModel):
    task: str
    starter: str = Field(description="에러 없이 실행되는 시작 코드 (TODO + pass)")
    solution: Optional[str] = Field(None, description="모범답안 전체 코드. 검증과 '정답 보기'에만 사용")
    stdin: str = ""
    continue_from: Optional[int] = Field(None, description="'이전 단계 내 코드 가져오기' 대상 단계 id")
    exact: bool = Field(False, description="True면 출력 전체가 expect와 같아야 통과")
    tests: list[LabTest]


class Step(BaseModel):
    id: int
    tab: str = Field(description="상단 탭에 보이는 짧은 이름")
    goal: str
    heading: str
    intro: str = ""
    think: list[ThinkQ] = Field(default_factory=list)
    quiz: list[Quiz] = Field(default_factory=list)
    blanks: Optional[str] = Field(None, description="코드 안의 [[정답]] 을 입력칸으로 바꾼다")
    hint: Optional[str] = None
    lab: Optional[Lab] = None
    pitfalls: list[str] = Field(default_factory=list)


class Example(BaseModel):
    input: str
    output: str


class Problem(BaseModel):
    statement: str
    requirements: list[str]
    examples: list[Example] = Field(default_factory=list)
    extra: Optional[str] = None


class Exercise(BaseModel):
    title: str
    think: list[ThinkQ] = Field(default_factory=list)
    hint: Optional[str] = None
    lab: Lab


class Workbook(BaseModel):
    title: str
    language: Literal["python"] = "python"
    problem: Problem
    memo_prompts: list[str]
    steps: list[Step]
    exercises: list[Exercise] = Field(default_factory=list)
    notes: list[str] = Field(default_factory=list, description="문제가 모호해서 해석한 부분")


class CreateRequest(BaseModel):
    problem: str = Field(max_length=6000)
    level: Literal["beginner", "intermediate"] = "beginner"
    extra: Optional[str] = Field(None, max_length=1000)
