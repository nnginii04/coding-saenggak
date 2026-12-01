"""API 라우터. 생성은 오래 걸리므로 작업(job)으로 돌리고 진행 상황을 조회하게 한다.
위치 찾기(학습자 코드가 어느 단계에서 막혔나)는 브라우저에서 단계별 테스트를 돌려서 한다."""
import asyncio
import uuid

from fastapi import APIRouter, HTTPException

from . import store
from .generator import ClaudeDesigner, create_ladder
from .schemas import CreateRequest, Ladder
from .verifier import verify

router = APIRouter(prefix="/api")
JOBS: dict[str, dict] = {}  # MVP: 메모리. 서버 재시작하면 진행 중 작업은 사라짐

_designer: ClaudeDesigner | None = None


def get_designer() -> ClaudeDesigner:
    global _designer
    if _designer is None:
        _designer = ClaudeDesigner()
    return _designer


def _run_job(job_id: str, req: CreateRequest) -> None:
    job = JOBS[job_id]

    def status(s: str, attempt: int) -> None:
        job.update(status=s, attempt=attempt)

    try:
        ladder, failures = create_ladder(get_designer(), req.problem, req.level, req.code, on_status=status)
        if failures:
            # TODO: 통과한 앞 단계까지만 잘라서 보여주기 (설계 문서 파이프라인 4번)
            job.update(status="failed", errors=[str(f) for f in failures])
        else:
            job.update(status="done", slug=store.save(ladder, req.code))
    except Exception as e:  # noqa: BLE001
        job.update(status="failed", errors=[repr(e)])


@router.post("/ladders")
async def create(req: CreateRequest) -> dict:
    # TODO: IP당 하루 생성 횟수 제한
    job_id = uuid.uuid4().hex
    JOBS[job_id] = {"status": "queued", "attempt": 0}
    asyncio.get_running_loop().run_in_executor(None, _run_job, job_id, req)
    return {"job_id": job_id}


@router.get("/jobs/{job_id}")
def job_status(job_id: str) -> dict:
    if job_id not in JOBS:
        raise HTTPException(404, "작업을 찾을 수 없어요")
    return JOBS[job_id]


@router.get("/ladders/{slug}")
def get_ladder(slug: str) -> dict:
    found = store.load(slug)
    if found is None:
        raise HTTPException(404, "사다리를 찾을 수 없어요")
    ladder, code = found
    return {"ladder": ladder.model_dump(), "learner_code": code}


@router.post("/verify")
def verify_ladder(ladder: Ladder) -> dict:
    failures = verify(ladder)
    return {"ok": not failures, "failures": [str(f) for f in failures]}
