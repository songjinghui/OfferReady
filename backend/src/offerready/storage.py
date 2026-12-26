"""面试 JSON 存档：原子写入、读取校验和可读错误。"""

import json
from dataclasses import asdict
from pathlib import Path
from typing import Any

from offerready.interview import (
    InterviewPhase,
    InterviewState,
    QuestionReport,
)


class InterviewStorageError(ValueError):
    """存档无法读取、校验或保存时抛出的业务错误。"""


REQUIRED_FIELDS = {
    "interview_id",
    "current_state",
    "current_question",
    "total_questions",
    "current_followup_question",
    "responses",
}


def _validate_data(data: Any) -> InterviewPhase:
    if not isinstance(data, dict):
        raise InterviewStorageError("存档已损坏：顶层必须是 JSON 对象")

    missing = REQUIRED_FIELDS - data.keys()
    if missing:
        raise InterviewStorageError(f"存档缺少字段：{', '.join(sorted(missing))}")

    if not isinstance(data["interview_id"], str) or not data["interview_id"].strip():
        raise InterviewStorageError("存档校验失败：interview_id 必须是非空字符串")

    for field_name in ("current_question", "total_questions", "current_followup_question"):
        if type(data[field_name]) is not int:
            raise InterviewStorageError(f"存档校验失败：{field_name} 必须是整数")

    total_questions = data["total_questions"]
    current_question = data["current_question"]
    followup_question = data["current_followup_question"]
    if total_questions < 1:
        raise InterviewStorageError("存档校验失败：total_questions 必须大于 0")
    if not 1 <= current_question <= total_questions:
        raise InterviewStorageError("存档校验失败：current_question 超出题目范围")
    if followup_question not in (0, 1):
        raise InterviewStorageError("存档校验失败：current_followup_question 只能是 0 或 1")

    try:
        phase = InterviewPhase(data["current_state"])
    except (TypeError, ValueError) as exc:
        raise InterviewStorageError("存档校验失败：current_state 不是合法阶段") from exc

    if phase == InterviewPhase.FOLLOWUP_ANSWER and followup_question != 1:
        raise InterviewStorageError("存档校验失败：追问阶段的追问序号必须为 1")
    if phase != InterviewPhase.FOLLOWUP_ANSWER and followup_question != 0:
        raise InterviewStorageError("存档校验失败：非追问阶段的追问序号必须为 0")

    responses = data["responses"]
    if not isinstance(responses, list):
        raise InterviewStorageError("存档校验失败：responses 必须是题目报告列表")
    for item in responses:
        if not isinstance(item, dict):
            raise InterviewStorageError("存档校验失败：responses 条目必须是对象")
        required = {"question_id", "question", "answer", "followup_list", "answer_state"}
        if not required <= item.keys():
            raise InterviewStorageError("存档校验失败：题目报告缺少字段")
        if not isinstance(item["question_id"], int):
            raise InterviewStorageError("存档校验失败：question_id 必须是整数")
        if not isinstance(item["question"], str) or not isinstance(item["answer"], str):
            raise InterviewStorageError("存档校验失败：question 和 answer 必须是字符串")
        if not isinstance(item["answer_state"], str):
            raise InterviewStorageError("存档校验失败：answer_state 必须是字符串")
        followups = item["followup_list"]
        if not isinstance(followups, list):
            raise InterviewStorageError("存档校验失败：followup_list 必须是列表")
        for followup in followups:
            if not isinstance(followup, dict) or not {
                "question",
                "ans",
                "state",
            } <= followup.keys():
                raise InterviewStorageError("存档校验失败：追问记录缺少 question/ans/state")
            if followup["state"] not in ("pending", "answered"):
                raise InterviewStorageError("存档校验失败：追问 state 只能是 pending 或 answered")

    return phase


def save_interview(state: InterviewState, path: Path) -> None:
    """先完整写入同目录临时文件，再原子替换正式存档。"""
    data = asdict(state)
    data["current_state"] = state.current_state.value
    _validate_data(data)

    temp_path = path.with_name(f".{path.name}.tmp")
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        with temp_path.open("w", encoding="utf-8") as file:
            json.dump(data, file, ensure_ascii=False, indent=2)
        temp_path.replace(path)
    except OSError as exc:
        raise InterviewStorageError(f"无法保存存档：{exc}") from exc
    finally:
        try:
            temp_path.unlink()
        except FileNotFoundError:
            pass


def load_interview(path: Path) -> InterviewState:
    """读取并校验存档；失败时只报错，不修改原文件。"""
    try:
        with path.open("r", encoding="utf-8") as file:
            data = json.load(file)
    except FileNotFoundError as exc:
        raise InterviewStorageError(f"存档不存在：{path}") from exc
    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise InterviewStorageError("存档已损坏：不是有效的 UTF-8 JSON 文件") from exc
    except OSError as exc:
        raise InterviewStorageError(f"无法读取存档：{exc}") from exc

    phase = _validate_data(data)
    responses = [
        QuestionReport(
            question_id=item["question_id"],
            question=item["question"],
            answer=item["answer"],
            followup_list=item["followup_list"],
            answer_state=item["answer_state"],
        )
        for item in data["responses"]
    ]
    return InterviewState(
        interview_id=data["interview_id"],
        total_questions=data["total_questions"],
        current_question=data["current_question"],
        current_state=phase,
        current_followup_question=data["current_followup_question"],
        responses=responses,
    )


def get_file_path(interview_id: int) -> Path:
    return Path(f"interview_{interview_id}.json")
