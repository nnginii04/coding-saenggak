// 학습자 진행 상황은 브라우저에만 저장한다 (로그인 없음). 연습장마다 키 앞에 slug 를 붙인다.
export function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 저장 못 해도 동작은 계속 */ }
}

export const norm = (s: string) => s.toLowerCase().replace(/\s+/g, "").replace(/'/g, '"');
