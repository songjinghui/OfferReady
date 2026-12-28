# backend/main.py
"""FastAPI 接入层。

只做两件事：
1. 把 offerready 包里已有的纯函数包成 HTTP 路由，纯函数本身一行不动。
2. 统一处理存档错误 -> 4xx 可读错误，不把业务错误泄漏成 500。

状态唯一真相源：后端 JSON 存档文件（backend/data/interview/<id>.json）。
每次请求都是：读文件 -> 跑纯函数 -> 原子写回 -> 返回新 state。
"""

from dataclasses import asdict
from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from offerready.interview import (
    INTERVIEW_QUESTIONS,
    InterviewPhase,
    InterviewState,
    start_interview,
    submit_followup_answer,
    submit_main_answer,
)
from offerready.report import generate_report
from offerready.resume_storage import (
    ResumeProfile,
    ResumeStorageError,
    load_resume,
    save_resume,
)
from offerready.storage import (
    InterviewStorageError,
    load_interview,
    save_interview,
)

# 数据目录：与 main.py 同目录的 data/，后续换数据库时只改这一层。
DATA_DIR = Path(__file__).parent / "data"
INTERVIEW_DIR = DATA_DIR / "interview"
RESUME_PATH = DATA_DIR / "resume.json"

app = FastAPI(title="OfferReady API", version="0.1.0")

# 前端 dev server 默认 5173，放行本地开发。
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- 请求/响应模型 ----------

class AnswerRequest(BaseModel):
    answer: str


class InterviewStateResponse(BaseModel):
    interviewId: str
    currentState: str
    currentQuestion: int
    totalQuestions: int
    currentFollowupQuestion: int
    currentQuestionText: str
    currentFollowupText: str
    responses: list[dict]


class ResumeProfileRequest(BaseModel):
    lines: list[str]


# ---------- 内部工具 ----------

def _interview_path(interview_id: str) -> Path:
    return INTERVIEW_DIR / f"{interview_id}.json"


def _state_to_response(state: InterviewState) -> InterviewStateResponse:
    snapshot = INTERVIEW_QUESTIONS[state.current_question - 1]
    return InterviewStateResponse(
        interviewId=state.interview_id,
        currentState=state.current_state.value,
        currentQuestion=state.current_question,
        totalQuestions=state.total_questions,
        currentFollowupQuestion=state.current_followup_question,
        currentQuestionText=snapshot["text"],
        currentFollowupText=snapshot["followup"],
        responses=[asdict(report) for report in state.responses],
    )


def _load_state(interview_id: str) -> InterviewState:
    path = _interview_path(interview_id)
    if not path.exists():
        raise HTTPException(status_code=404, detail=f"面试会话不存在：{interview_id}")
    try:
        return load_interview(path)
    except InterviewStorageError as exc:
        # 坏档：返回 4xx，不覆盖原文件。
        raise HTTPException(status_code=422, detail=str(exc)) from exc


def _save_state(state: InterviewState) -> None:
    path = _interview_path(state.interview_id)
    try:
        save_interview(state, path)
    except InterviewStorageError as exc:
        raise HTTPException(status_code=500, detail=f"保存失败：{exc}") from exc


# ---------- 健康检查 ----------

@app.get("/api/health")
def health():
    return {"status": "ok"}


# ---------- 面试会话 ----------

@app.post("/api/interview/start", response_model=InterviewStateResponse)
def api_start():
    """新建一场面试：生成真实 interview_id，写初始 state。"""
    interview_id = uuid4().hex
    state = InterviewState(interview_id=interview_id)
    started = start_interview(state)
    _save_state(started)
    return _state_to_response(started)


@app.get("/api/interview/{interview_id}", response_model=InterviewStateResponse)
def api_get(interview_id: str):
    """刷新页面时恢复进度：从后端文件读回当前 state。"""
    return _state_to_response(_load_state(interview_id))


@app.post("/api/interview/{interview_id}/main", response_model=InterviewStateResponse)
def api_main(interview_id: str, req: AnswerRequest):
    state = _load_state(interview_id)
    if state.is_end:
        raise HTTPException(status_code=409, detail="面试已结束，不能再提交主答")
    if state.current_state != InterviewPhase.MAIN_ANSWER:
        raise HTTPException(status_code=409, detail="当前不是主答阶段")
    new_state = submit_main_answer(state, req.answer)
    _save_state(new_state)
    return _state_to_response(new_state)


@app.post("/api/interview/{interview_id}/followup", response_model=InterviewStateResponse)
def api_followup(interview_id: str, req: AnswerRequest):
    state = _load_state(interview_id)
    if state.is_end:
        raise HTTPException(status_code=409, detail="面试已结束，不能再提交追答")
    if state.current_state != InterviewPhase.FOLLOWUP_ANSWER:
        raise HTTPException(status_code=409, detail="当前不是追答阶段")
    new_state = submit_followup_answer(state, req.answer)
    _save_state(new_state)
    return _state_to_response(new_state)


@app.get("/api/interview/{interview_id}/report")
def api_report(interview_id: str):
    state = _load_state(interview_id)
    report = generate_report(state)
    return {
        "interviewId": report.interview_id,
        "totalQuestions": report.total_questions,
        "currentQuestion": report.current_question,
        "currentState": report.current_state,
        "questions": [asdict(item) for item in report.questions],
    }


# ---------- 简历画像 ----------

@app.get("/api/resume")
def api_get_resume():
    if not RESUME_PATH.exists():
        return {"lines": []}
    try:
        profile = load_resume(RESUME_PATH)
    except ResumeStorageError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return {"lines": profile.lines}


@app.post("/api/resume")
def api_save_resume(req: ResumeProfileRequest):
    profile = ResumeProfile(lines=req.lines)
    try:
        save_resume(profile, RESUME_PATH)
    except ResumeStorageError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return {"lines": profile.lines}
