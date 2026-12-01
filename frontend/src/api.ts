import type { JobStatus, LadderResponse } from "./types";

async function json<T>(r: Response): Promise<T> {
  if (!r.ok) throw new Error((await r.text()) || r.statusText);
  return r.json() as Promise<T>;
}

export const api = {
  create: (problem: string, code: string, level: string) =>
    fetch("/api/ladders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ problem, code: code.trim() ? code : null, level }),
    }).then((r) => json<{ job_id: string }>(r)),
  job: (id: string) => fetch(`/api/jobs/${id}`).then((r) => json<JobStatus>(r)),
  ladder: (slug: string) => fetch(`/api/ladders/${slug}`).then((r) => json<LadderResponse>(r)),
};
