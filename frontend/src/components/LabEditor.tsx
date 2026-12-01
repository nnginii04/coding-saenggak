import { useRef, useState, type KeyboardEvent } from "react";
import type { Lab } from "../types";
import { friendlyError, preloadPython, runPython, type Files } from "../runner/pyWorker";
import { gradeLab, type TestReport } from "../runner/grade";
import { load, save } from "../storage";

interface Props {
  lab: Lab;
  storeKey: string;
  getPrevCode?: () => string | null; // continue_from 단계에서 학습자가 쓴 코드
  myCode?: string;                    // 학습자가 처음에 넣은 자기 코드
  onPass?: () => void;
}

/** Tab = 스페이스 4칸, Enter = 들여쓰기 유지(콜론 뒤엔 한 단계 더), Backspace = 4칸 지우기. Esc 후 Tab 은 포커스 이동. */
function useEditorKeys(setCode: (v: string) => void) {
  const escaped = useRef(false);
  return (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    const put = (text: string, from: number, to: number) => {
      ta.setRangeText(text, from, to, "end");
      setCode(ta.value);
    };
    if (e.key === "Escape") { escaped.current = true; return; }
    if (e.key === "Tab" && !e.shiftKey && !escaped.current) { e.preventDefault(); put("    ", ta.selectionStart, ta.selectionEnd); return; }
    escaped.current = false;
    const s = ta.selectionStart;
    const line = ta.value.slice(0, s).split("\n").at(-1) ?? "";
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      const pad = (line.match(/^ */)?.[0] ?? "") + (/:\s*$/.test(line) ? "    " : "");
      put("\n" + pad, s, ta.selectionEnd);
    } else if (e.key === "Backspace" && s === ta.selectionEnd && line.length >= 4 && /^ +$/.test(line) && line.length % 4 === 0) {
      e.preventDefault();
      put("", s - 4, s);
    }
  };
}

export function LabEditor({ lab, storeKey, getPrevCode, myCode, onPass }: Props) {
  const [code, setCodeState] = useState(() => load(storeKey + ":code", lab.starter));
  const [stdin, setStdin] = useState(() => load(storeKey + ":stdin", lab.stdin));
  const [out, setOut] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [reports, setReports] = useState<TestReport[] | null>(null);
  const [files, setFiles] = useState<Files>({});

  const setCode = (v: string) => { setCodeState(v); save(storeKey + ":code", v); };
  const onKeyDown = useEditorKeys(setCode);

  const run = async () => {
    setBusy("파이썬 준비 중… 처음 한 번만 몇 초 걸려요"); setReports(null);
    try {
      const r = await runPython(code, stdin, files);
      setOut(r.out.join("\n") || "(출력 없음)"); setErr(friendlyError(r));
      if (!r.timeout) setFiles(r.files);
    } catch { setErr("실행기를 불러오지 못했어요. 인터넷 연결을 확인해 주세요."); }
    setBusy("");
  };

  const grade = async () => {
    setBusy("채점 중…");
    try {
      const rs = await gradeLab(code, lab);
      const lastR = rs.at(-1)!;
      setReports(rs); setOut(lastR.result.out.join("\n") || "(출력 없음)"); setErr(friendlyError(lastR.result));
      if (rs.length === lab.tests.length && rs.every((r) => r.ok)) onPass?.();
    } catch { setErr("실행기를 불러오지 못했어요."); }
    setBusy("");
  };

  const allOk = reports !== null && reports.length === lab.tests.length && reports.every((r) => r.ok);

  return (
    <div className="lab">
      <div className="labhead"><b>직접 쳐보기</b><span>{lab.task}</span></div>
      <div className="labbody">
        <textarea className="ed" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={onKeyDown} onFocus={preloadPython} aria-label="파이썬 코드 에디터" />
        <div className="btns">
          <button className="btn main" type="button" onClick={run}>실행</button>
          <button className="btn main" type="button" onClick={grade}>채점</button>
          {myCode && <button className="btn" type="button" onClick={() => setCode(myCode)}>내 코드로 시작</button>}
          {getPrevCode && <button className="btn" type="button" onClick={() => { const p = getPrevCode(); if (p) setCode(p); }}>이전 단계 내 코드 가져오기</button>}
          <button className="btn" type="button" onClick={() => { setCode(lab.starter); setStdin(lab.stdin); setReports(null); }}>처음 코드로</button>
          <span className="status">{busy}</span>
        </div>
        <div className="io">
          <label><span className="lbl">입력값 (한 줄에 하나씩)</span>
            <textarea className="in" value={stdin} onChange={(e) => { setStdin(e.target.value); save(storeKey + ":stdin", e.target.value); }} />
          </label>
          <div><span className="lbl">실행 결과</span><pre className="out">{out}</pre><div className="err">{err}</div></div>
        </div>
        {reports && (
          <div className="res">
            <div className={"sum " + (allOk ? "ok" : "no")}>{allOk ? "모두 통과했어요!" : "아직이에요. ✗ 줄이 출력에 정확히 나와야 해요."}</div>
            {reports.map((r, i) => (
              <div key={i}>
                <div className="tip">{r.test.label ?? `${i + 1}번째`} · 입력: {r.test.stdin.split("\n").join(", ") || "없음"}</div>
                {r.test.expect.map((x, k) => <div key={k} className={"ln " + (k < r.hits ? "ok" : "no")}>{k < r.hits ? "✓" : "✗"} {x}</div>)}
              </div>
            ))}
          </div>
        )}
        {Object.keys(files).length > 0 && (
          <div className="tip">가상 폴더 파일: <code>{Object.keys(files).join(", ")}</code> <button className="btn" type="button" onClick={() => setFiles({})}>가상 파일 지우기</button></div>
        )}
      </div>
    </div>
  );
}
