import type { JobStatus, Workbook } from "./types";

async function json<T>(r: Response): Promise<T> {
  if (!r.ok) throw new Error((await r.text()) || r.statusText);
  return r.json() as Promise<T>;
}

export const api = {
  create: (problem: string, level: string, extra?: string) =>
    fetch("/api/workbooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ problem, level, extra: extra || null }),
    }).then((r) => json<{ job_id: string }>(r)),
  job: (id: string) => fetch(`/api/jobs/${id}`).then((r) => json<JobStatus>(r)),
  workbook: (slug: string) => fetch(`/api/workbooks/${slug}`).then((r) => json<Workbook>(r)),
};
