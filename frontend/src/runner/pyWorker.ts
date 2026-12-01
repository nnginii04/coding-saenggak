// 브라우저 안 Python 실행기. Pyodide 를 Web Worker 에서 돌려 화면이 멈추지 않게 하고,
// 무한 반복은 타임아웃으로 워커를 끊는다. 가상 폴더의 파일은 실행마다 주고받아
// "껐다 켜도 데이터 유지" 같은 요구도 채점할 수 있다. (수제 시제품의 실행기를 옮긴 것)

const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
const TIMEOUT_MS = 6000;

const WORKER_SRC = `
importScripts("${PYODIDE}pyodide.js");
let py = null;
const ready = loadPyodide({ indexURL: "${PYODIDE}" })
  .then(p => { py = p; postMessage({ t: "ready" }); })
  .catch(e => postMessage({ t: "fail", m: String(e) }));
const HOME = "/home/pyodide";
onmessage = async (e) => {
  await ready; if (!py) return;
  const { id, code, lines, files, call } = e.data;
  const out = [];
  py.setStdout({ batched: s => out.push(s) });
  py.setStderr({ batched: s => out.push(s) });
  try {
    py.FS.chdir(HOME);
    for (const f of py.FS.readdir(HOME)) if (f !== "." && f !== "..") { try { py.FS.unlink(HOME + "/" + f); } catch (_) {} }
    for (const [n, c] of Object.entries(files || {})) py.FS.writeFile(HOME + "/" + n, c);
  } catch (_) {}
  let err = null;
  let value = null;
  try {
    py.globals.set("_stdin_lines", py.toPy(lines));
    py.runPython("import builtins\\n_it = iter(_stdin_lines)\\ndef _inp(prompt=''):\\n    if prompt: print(prompt, end='')\\n    try:\\n        return next(_it)\\n    except StopIteration:\\n        raise EOFError('NO_MORE_INPUT')\\nbuiltins.input = _inp");
    const g = py.runPython("{'__name__': '__main__'}");
    await py.runPythonAsync(code, { globals: g });
    if (call) {
      // 함수형 테스트: 코드를 실행한 뒤 call.name(*call.args) 의 반환값을 JSON 문자열로 돌려준다
      py.globals.set("_call_ns", g);
      py.globals.set("_call_args", py.toPy(call.args));
      const name = JSON.stringify(call.name);
      py.runPython("import json as _j\\nif " + name + " not in _call_ns or not callable(_call_ns[" + name + "]):\\n    raise NameError('함수 ' + " + name + " + ' 를 찾을 수 없어요')\\n_call_v = _j.dumps(_call_ns[" + name + "](*_call_args), ensure_ascii=False, default=repr)");
      value = py.globals.get("_call_v");
    }
  } catch (x) { err = String((x && x.message) || x); }
  const nf = {};
  try {
    for (const f of py.FS.readdir(HOME)) {
      if (f === "." || f === "..") continue;
      if (py.FS.isFile(py.FS.stat(HOME + "/" + f).mode)) nf[f] = py.FS.readFile(HOME + "/" + f, { encoding: "utf8" });
    }
  } catch (_) {}
  postMessage({ t: "done", id, out, err, files: nf, value });
};`;

export type Files = Record<string, string>;
export interface RunResult {
  out: string[];
  err: string | null;
  files: Files;
  timeout?: boolean;
  value?: string | null; // 함수형 테스트의 반환값 (JSON 문자열)
}
export interface Call { name: string; args: unknown[] }

let workerPromise: Promise<Worker> | null = null;
let chain: Promise<unknown> = Promise.resolve();

function getWorker(): Promise<Worker> {
  if (workerPromise) return workerPromise;
  workerPromise = new Promise((resolve, reject) => {
    const w = new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: "text/javascript" })));
    w.onmessage = (e) => {
      if (e.data.t === "ready") resolve(w);
      else if (e.data.t === "fail") { workerPromise = null; reject(new Error(e.data.m)); }
    };
    w.onerror = (ev) => { workerPromise = null; reject(new Error(ev.message || "worker error")); };
  });
  return workerPromise;
}

/** 에디터에 처음 들어갈 때 불러 두면 첫 실행이 빨라진다. */
export function preloadPython(): void { getWorker().catch(() => {}); }

export function runPython(code: string, stdin: string, files: Files = {}, call: Call | null = null): Promise<RunResult> {
  const lines = stdin === "" ? [] : stdin.replace(/\r/g, "").split("\n");
  const job = chain.then(async () => {
    const w = await getWorker();
    return new Promise<RunResult>((resolve) => {
      const id = Math.random();
      const timer = setTimeout(() => { w.terminate(); workerPromise = null; resolve({ out: [], err: null, files, timeout: true }); }, TIMEOUT_MS);
      w.onmessage = (e) => {
        if (e.data.t === "done" && e.data.id === id) { clearTimeout(timer); resolve(e.data as RunResult); }
      };
      w.postMessage({ id, code, lines, files, call });
    });
  });
  chain = job.catch(() => {});
  return job;
}

/** 에러를 초보자가 읽을 수 있는 한 줄로. */
export function friendlyError(r: RunResult): string {
  if (r.timeout) return "6초가 지나도 끝나지 않아서 멈췄어요. 무한 반복일 수 있어요. input()이나 break가 빠지지 않았는지 확인해 보세요.";
  if (!r.err) return "";
  if (r.err.includes("NO_MORE_INPUT")) return "입력값이 다 떨어져서 멈췄어요. 입력값 마지막에 종료 번호가 있는지 확인해 보세요.";
  const lines = r.err.trim().split("\n");
  let lineNo = "";
  for (const l of lines) { const m = l.match(/File "<exec>", line (\d+)/); if (m) lineNo = m[1]; }
  return "에러: " + lines[lines.length - 1] + (lineNo ? `  (${lineNo}번째 줄)` : "");
}
