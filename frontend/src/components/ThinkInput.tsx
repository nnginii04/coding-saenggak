import { useState } from "react";
import type { ThinkQ } from "../types";
import { load, norm, save } from "../storage";

/** 먼저 적고 → 비교. 비워두고 비교를 누르면 답을 보여주지 않는다. */
export function ThinkInput({ item, storeKey }: { item: ThinkQ; storeKey: string }) {
  const [value, setValue] = useState(() => load(storeKey, ""));
  const [shown, setShown] = useState<null | "empty" | "ok" | "check" | "plain">(null);

  const compare = () => {
    if (!value.trim()) return setShown("empty");
    if (item.keywords.length === 0) return setShown("plain");
    const v = norm(value);
    setShown(item.keywords.some((k) => v.includes(norm(k))) ? "ok" : "check");
  };

  return (
    <li className="think-item">
      <div>{item.q}</div>
      <div className="wr">
        <input
          value={value}
          placeholder="내 답 적기"
          onChange={(e) => { setValue(e.target.value); save(storeKey, e.target.value); }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) compare(); }}
        />
        <button type="button" onClick={compare}>비교</button>
        {shown === "empty" && <span className="a no">먼저 내 생각을 적어 보세요.</span>}
        {shown === "ok" && <span className="a">맞았어요 · {item.answer}</span>}
        {shown === "check" && <span className="a">다시 보기 · 모범답안: {item.answer}</span>}
        {shown === "plain" && <span className="a">모범답안: {item.answer}</span>}
      </div>
    </li>
  );
}
