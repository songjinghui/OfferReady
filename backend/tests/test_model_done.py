"""consume_model_done 裁决与 failure_reason 可观测性。"""

from copy import deepcopy

from offerready.interview import (
    InterviewPhase,
    InterviewState,
    consume_model_done,
    end_interview,
    start_interview,
    submit_followup_answer,
    submit_main_answer,
)

CLEAR_ANSWER = "我会结合数据是否有序以及是否需要按键查找来说明具体使用场景。"


def make_main_state() -> InterviewState:
    return start_interview(InterviewState(interview_id="test-d1"))


def make_ended_state() -> InterviewState:
    state = make_main_state()
    state = submit_main_answer(state, CLEAR_ANSWER)
    state = submit_main_answer(state, CLEAR_ANSWER)
    state = submit_main_answer(state, CLEAR_ANSWER)
    return state


# --- consume_model_done：越界拒绝 ---


def test_model_requests_fourth_question_is_rejected():
    main = make_main_state()

    result = consume_model_done(main, question_index=4)

    assert result.failure_reason != ""
    assert result.current_question == main.current_question
    assert result.current_state == main.current_state


def test_model_requests_second_followup_is_rejected():
    main = make_main_state()

    result = consume_model_done(main, followup_index=2)

    assert "每题最多" in result.failure_reason
    assert result.current_question == main.current_question


def test_model_suggestion_after_end_is_rejected():
    ended = make_ended_state()

    result = consume_model_done(ended, question_index=2)

    assert result.is_end
    assert result.failure_reason != ""


def test_valid_followup_suggestion_clears_reason_and_keeps_state():
    main = make_main_state()

    result = consume_model_done(main, followup_index=1, is_followup=True)

    assert result.failure_reason == ""
    assert result.current_question == 1
    assert result.current_state == InterviewPhase.MAIN_ANSWER


def test_suggestion_in_wrong_phase_is_rejected():
    """追答态收到追问建议：仅主答态可以触发追问。"""
    followup = submit_main_answer(make_main_state(), "用过")

    result = consume_model_done(followup, followup_index=1, is_followup=True)

    assert "仅主答态" in result.failure_reason


# --- failure_reason 可观测性 ---


def test_wrong_phase_submission_records_failure_reason():
    initial = InterviewState(interview_id="test-d1")

    result = submit_main_answer(initial, CLEAR_ANSWER)

    assert "主答态" in result.failure_reason
    assert result.current_state == initial.current_state  # 业务字段不变
    assert result.responses == initial.responses


def test_blank_main_answer_records_failure_reason():
    main = make_main_state()

    result = submit_main_answer(main, "   ")

    assert result.failure_reason != ""


def test_end_repeated_records_failure_reason():
    ended = make_ended_state()

    result = end_interview(ended)

    assert "已结束" in result.failure_reason


def test_failure_reason_is_immutable_snapshot():
    main = make_main_state()
    snapshot = deepcopy(main)

    consume_model_done(main, question_index=4)

    assert main == snapshot  # 原对象不被修改
