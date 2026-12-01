import { useEffect, useState } from "react";
import { api } from "./api";
import type { Workbook } from "./types";
import { CreatePage } from "./pages/CreatePage";
import { WorkbookPage } from "./pages/WorkbookPage";
import demo from "../../examples/grade-manager.json";

// 라우팅은 해시로 단순하게: #/ 생성, #/demo 예제, #/w/<slug> 연습장
function useHash() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return hash;
}

function RemoteWorkbook({ slug }: { slug: string }) {
  const [wb, setWb] = useState<Workbook | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { api.workbook(slug).then(setWb).catch((e) => setErr(String(e))); }, [slug]);
  if (err) return <p className="band err">연습장을 불러오지 못했어요. {err}</p>;
  if (!wb) return <p className="band">불러오는 중…</p>;
  return <WorkbookPage wb={wb} slug={slug} />;
}

export default function App() {
  const hash = useHash();
  if (hash === "#/demo") return <WorkbookPage wb={demo as unknown as Workbook} slug="demo" />;
  const m = hash.match(/^#\/w\/([\w-]+)$/);
  if (m) return <RemoteWorkbook slug={m[1]} />;
  return <CreatePage />;
}
