// backend/app/schemas.py 와 같은 모양. 스키마를 바꾸면 둘 다 바꾼다.

export interface ThinkQ { q: string; answer: string; keywords: string[] }
export interface QuizOption { text: string; correct: boolean; why: string }
export interface Quiz { q: string; options: QuizOption[] }
// 콘솔형: stdin + expect(출력 줄). 함수형: call(args) 의 반환값이 returns 와 같은지.
export interface LabTest {
  stdin: string;
  expect: string[];
  call?: string | null;
  args: unknown[];
  returns?: unknown;
  fresh: boolean;
  label?: string | null;
}
export interface Lab {
  task: string;
  starter: string;
  solution?: string | null;
  stdin: string;
  continue_from?: number | null;
  exact: boolean;
  cumulative: boolean; // 최종 프로그램으로 이어지는 단계면 true (위치 찾기에 사용)
  tests: LabTest[];
}
export interface Step {
  id: number;
  tab: string;
  summary: string; // "여기까지 알아요"를 고를 때 보이는 한 줄
  goal: string;
  heading: string;
  intro?: string;
  think: ThinkQ[];
  quiz: Quiz[];
  hint?: string | null;
  blanks?: string | null;
  code?: string | null; // 이 단계에서 새로 생기는 코드 조각
  lab?: Lab | null;
  pitfalls: string[];
}
export interface Example { input: string; output: string; args?: unknown[] | null; returns?: unknown }
export interface Problem { kind: "console" | "function"; function?: string | null; statement: string; requirements: string[]; examples: Example[]; extra?: string | null }
export interface Exercise { title: string; think: ThinkQ[]; hint?: string | null; lab: Lab }
export interface Ladder {
  title: string;
  language: "python";
  problem: Problem;
  memo_prompts: string[];
  steps: Step[];
  exercises: Exercise[];
  notes: string[];
}
export interface JobStatus {
  status: "queued" | "designing" | "verifying" | "fixing" | "done" | "failed";
  attempt: number;
  slug?: string;
  errors?: string[];
}

export interface LadderResponse { ladder: Ladder; learner_code: string | null }
