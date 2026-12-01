// backend/app/schemas.py 와 같은 모양. 스키마를 바꾸면 둘 다 바꾼다.

export interface ThinkQ { q: string; answer: string; keywords: string[] }
export interface QuizOption { text: string; correct: boolean; why: string }
export interface Quiz { q: string; options: QuizOption[] }
export interface LabTest { stdin: string; expect: string[]; fresh: boolean; label?: string | null }
export interface Lab {
  task: string;
  starter: string;
  solution?: string | null;
  stdin: string;
  continue_from?: number | null;
  exact: boolean;
  tests: LabTest[];
}
export interface Step {
  id: number;
  tab: string;
  goal: string;
  heading: string;
  intro?: string;
  think: ThinkQ[];
  quiz: Quiz[];
  blanks?: string | null;
  hint?: string | null;
  lab?: Lab | null;
  pitfalls: string[];
}
export interface Example { input: string; output: string }
export interface Problem { statement: string; requirements: string[]; examples: Example[]; extra?: string | null }
export interface Exercise { title: string; think: ThinkQ[]; hint?: string | null; lab: Lab }
export interface Workbook {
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
