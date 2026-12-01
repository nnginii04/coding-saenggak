import { useEffect, useState } from "react";
import { api } from "./api";
import type { Ladder, LadderResponse } from "./types";
import { AskPage } from "./pages/AskPage";
import { LadderPage } from "./pages/LadderPage";
import demo from "../../examples/grade-manager.json";
import demoFn from "../../examples/pick-letters.json";

// 라우팅은 해시로 단순하게: #/ 문제 입력, #/demo 콘솔형 예제, #/demo-fn 함수형 예제, #/l/<slug> 사다리
function useHash() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return hash;
}

function RemoteLadder({ slug }: { slug: string }) {
  const [data, setData] = useState<LadderResponse | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { api.ladder(slug).then(setData).catch((e) => setErr(String(e))); }, [slug]);
  if (err) return <p className="band err">사다리를 불러오지 못했어요. {err}</p>;
  if (!data) return <p className="band">불러오는 중…</p>;
  return <LadderPage ladder={data.ladder} slug={slug} learnerCode={data.learner_code} />;
}

export default function App() {
  const hash = useHash();
  if (hash.startsWith("#/demo-fn")) return <LadderPage ladder={demoFn as unknown as Ladder} slug="demo-fn" />;
  if (hash.startsWith("#/demo")) return <LadderPage ladder={demo as unknown as Ladder} slug="demo" />;
  const m = hash.match(/^#\/l\/([\w-]+)/);
  if (m) return <RemoteLadder slug={m[1]} />;
  return <AskPage />;
}
