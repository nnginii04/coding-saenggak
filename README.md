# 생각연습장

코딩 문제를 넣으면, **생각하는 순서를 따라 직접 코드를 쳐 보며 푸는 단계별 연습장**을 자동으로 만들어 주는 웹앱입니다.

> 정답 코드를 보면 이해한 것 같은데, 혼자서는 시작을 못 한다.
> 필요한 건 정답이 아니라 문제를 쪼개는 생각의 순서다.

## 무엇을 하나요

1. 문제 텍스트를 붙여넣으면 Claude가 연습장을 설계합니다.
   문제 쪼개기 → 데이터 모양 → 뼈대 → 기능 하나씩 → 실행 예 비교 → 추가 요구 → 혼자 해보기
2. **모범답안을 실제로 실행해서** 단계별 채점 테스트를 통과하는지 검증하고, 실패하면 실패 내용을 붙여 다시 고치게 합니다(최대 3회).
3. 학습자는 링크 하나로 연습장을 열어 "먼저 적고 비교 → 빈칸 → 에디터에서 직접 실행·채점" 순서로 풉니다.
   Python은 브라우저 안(Pyodide, Web Worker)에서 돌아가서 서버 비용이 들지 않습니다.

## 구조

```
backend/   FastAPI · 생성(generator) · 검증(verifier, sandbox) · 저장(SQLite)
frontend/  React + Vite + TypeScript · 연습장 화면 · 브라우저 Python 실행기
examples/  grade-manager.json  수제 시제품을 스키마로 옮긴 기준 연습장
```

연습장 JSON 스키마의 기준은 `backend/app/schemas.py`이고, `frontend/src/types.ts`가 같은 모양을 따릅니다.

## 실행

```bash
# 백엔드
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
export ANTHROPIC_API_KEY=sk-ant-...      # 생성 기능에만 필요
pytest                                   # 검증기 테스트 (API 키 없이 동작)
uvicorn app.main:app --reload --port 8000

# 프론트엔드
cd frontend
npm install
npm run dev                              # http://localhost:5173
```

API 키가 없어도 `http://localhost:5173/#/demo`에서 예제 연습장을 바로 풀어볼 수 있습니다.

## API

| 메서드 | 경로 | 하는 일 |
| --- | --- | --- |
| POST | `/api/workbooks` | 생성 작업 시작 → `{job_id}` |
| GET | `/api/jobs/{job_id}` | 진행 상황 (designing · verifying · fixing · done · failed) |
| GET | `/api/workbooks/{slug}` | 연습장 JSON |
| POST | `/api/verify` | 연습장 JSON 직접 검증 |

## 검증 규칙

- 모범답안은 모든 테스트를 통과해야 한다
- 시작 코드는 에러 없이 돌되, 테스트를 통과하면 안 된다 (아무것도 안 해도 통과하는 테스트 방지)
- 문제의 실행 예는 마지막 단계 정답으로 재현돼야 한다
- 두 번째 테스트에서 `fresh: false`면 앞 실행의 파일을 이어받는다 ("다시 실행해도 데이터 유지" 검사)

## 진행 상황

- [x] 연습장 스키마, 검증기, 샌드박스, 생성 루프 (가짜 설계자로 테스트)
- [x] 연습장 화면, 브라우저 실행기, 채점
- [ ] 실제 Claude API로 문제 5개 생성, 통과율 측정
- [ ] 프로그램 구조 지도, 출제자 수정 화면
- [ ] 배포 (프론트 Vercel, 백엔드 Docker), IP당 생성 횟수 제한

## 주의

`sandbox.py`는 별도 프로세스와 시간 제한만 겁니다. 배포할 때는 네트워크가 막힌 Docker 컨테이너 안에서 실행하세요.
