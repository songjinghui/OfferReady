import json
from dataclasses import asdict, replace

import pytest

from offerready.interview import InterviewPhase, InterviewState, QuestionReport
from offerready.storage import (
    InterviewStorageError,
    load_interview,
    save_interview,
)


def followup_state() -> InterviewState:
    return InterviewState(
        interview_id="session-1",
        total_questions=3,
        current_question=1,
        current_state=InterviewPhase.FOLLOWUP_ANSWER,
        current_followup_question=1,
        responses=[
            QuestionReport(
                question_id=1,
                question="Python 中列表和字典分别适合保存什么数据？",
                answer="我负责过接口联调",
                followup_list=[
                    {
                        "question": "请结合一个具体使用场景，说明你会怎样选择列表或字典。",
                        "ans": "",
                        "state": "pending",
                    }
                ],
                answer_state="main",
            )
        ],
    )


def valid_payload() -> dict:
    state = followup_state()
    return {
        "interview_id": state.interview_id,
        "total_questions": state.total_questions,
        "current_question": state.current_question,
        "current_state": state.current_state.value,
        "current_followup_question": state.current_followup_question,
        "responses": [asdict(report) for report in state.responses],
    }


def write_payload(path, payload) -> None:
    path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")


def test_followup_state_survives_json_roundtrip(tmp_path):
    state = followup_state()
    file_path = tmp_path / "interview.json"

    save_interview(state, file_path)
    loaded = load_interview(file_path)

    assert loaded == state
    assert loaded is not state
    assert loaded.current_state == InterviewPhase.FOLLOWUP_ANSWER
    assert loaded.current_followup_question == 1
    assert loaded.responses[0].answer == "我负责过接口联调"
    assert loaded.responses[0].followup_list[0]["state"] == "pending"


def test_corrupt_json_reports_error_without_changing_original(tmp_path):
    file_path = tmp_path / "interview.json"
    original = b'{"interview_id": "session-1", '
    file_path.write_bytes(original)

    with pytest.raises(InterviewStorageError, match="存档已损坏"):
        load_interview(file_path)

    assert file_path.read_bytes() == original


def test_missing_field_is_rejected_without_changing_original(tmp_path):
    payload = valid_payload()
    del payload["responses"]
    file_path = tmp_path / "interview.json"
    write_payload(file_path, payload)
    original = file_path.read_bytes()

    with pytest.raises(InterviewStorageError, match="缺少字段.*responses"):
        load_interview(file_path)

    assert file_path.read_bytes() == original


@pytest.mark.parametrize(
    ("field", "value", "message"),
    [
        ("interview_id", "", "interview_id"),
        ("current_state", "unknown", "current_state"),
        ("current_question", 0, "current_question"),
        ("current_question", True, "current_question"),
        ("total_questions", 0, "total_questions"),
        ("current_followup_question", 0, "追问序号"),
        ("responses", [{"question_id": "bad", "question": "q", "answer": "a", "followup_list": [], "answer_state": "main"}], "question_id"),
        ("responses", [{"question_id": 1, "question": "q", "answer": "a", "followup_list": [{"question": "f", "ans": "", "state": "bad"}], "answer_state": "main"}], "state"),
    ],
)
def test_invalid_field_is_rejected(tmp_path, field, value, message):
    payload = valid_payload()
    payload[field] = value
    file_path = tmp_path / "interview.json"
    write_payload(file_path, payload)

    with pytest.raises(InterviewStorageError, match=message):
        load_interview(file_path)


def test_non_object_json_is_rejected(tmp_path):
    file_path = tmp_path / "interview.json"
    write_payload(file_path, [])

    with pytest.raises(InterviewStorageError, match="顶层必须是 JSON 对象"):
        load_interview(file_path)


def test_failed_save_preserves_old_file_and_removes_temp_file(tmp_path, monkeypatch):
    file_path = tmp_path / "interview.json"
    original = b'{"old": "complete archive"}'
    file_path.write_bytes(original)

    def fail_after_partial_write(data, file, **kwargs):
        file.write('{"partial":')
        raise RuntimeError("simulated write failure")

    monkeypatch.setattr("offerready.storage.json.dump", fail_after_partial_write)

    with pytest.raises(RuntimeError, match="simulated write failure"):
        save_interview(followup_state(), file_path)

    assert file_path.read_bytes() == original
    assert list(tmp_path.glob("*.tmp")) == []


def test_invalid_state_is_not_saved(tmp_path):
    file_path = tmp_path / "interview.json"
    invalid_state = replace(followup_state(), current_question=0)

    with pytest.raises(InterviewStorageError, match="current_question"):
        save_interview(invalid_state, file_path)

    assert not file_path.exists()


def test_missing_archive_has_readable_error(tmp_path):
    with pytest.raises(InterviewStorageError, match="存档不存在"):
        load_interview(tmp_path / "missing.json")
