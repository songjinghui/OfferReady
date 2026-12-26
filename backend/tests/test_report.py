from copy import deepcopy

from offerready.interview import (
    InterviewPhase,
    InterviewState,
    QuestionReport,
    end_interview,
    start_interview,
    submit_followup_answer,
    submit_main_answer,
)
from offerready.report import generate_report


CLEAR_ANSWER = "我会结合数据是否有序以及是否需要按键查找来说明具体使用场景。"
FOLLOWUP_ANSWER = "列表适合按顺序保存数据，字典适合通过键快速查找。"


def full_interview() -> InterviewState:
    """完成一场三题面试（第 1 题走追问，第 2、3 题直接清晰回答）。"""
    state = start_interview(InterviewState(interview_id="test-report"))
    # 第 1 题：含糊主答 → 追问
    state = submit_main_answer(state, "用过")
    # 第 1 题：追答 → 推进到第 2 题
    state = submit_followup_answer(state, FOLLOWUP_ANSWER)
    # 第 2、3 题：清晰主答直接推进
    state = submit_main_answer(state, CLEAR_ANSWER)
    state = submit_main_answer(state, CLEAR_ANSWER)
    return state


def test_report_contains_all_three_questions_with_original_answers():
    report = generate_report(full_interview())

    assert report.interview_id == "test-report"
    assert report.total_questions == 3
    assert report.current_state == InterviewPhase.ENDED.value
    assert len(report.questions) == 3

    # 第 1 题：主答 + 追答
    q1 = report.questions[0]
    assert q1.question_id == 1
    assert q1.answer == "用过"
    assert q1.answer_state == "已作答"
    assert len(q1.followup_list) == 1
    assert q1.followup_list[0]["state"] == "answered"
    assert q1.followup_list[0]["ans"] == FOLLOWUP_ANSWER

    # 第 2、3 题：主答、无追问
    for index in (1, 2):
        question = report.questions[index]
        assert question.question_id == index + 1
        assert question.answer == CLEAR_ANSWER
        assert question.followup_list == []
        assert question.answer_state == "已作答"


def test_early_end_shows_unanswered_remaining_questions():
    state = start_interview(InterviewState(interview_id="early-end"))
    state = submit_main_answer(state, CLEAR_ANSWER)  # 完成第 1 题，进入第 2 题
    state = end_interview(state)  # 提前结束

    report = generate_report(state)

    assert len(report.questions) == 3
    # 第 1 题：已作答
    assert report.questions[0].answer_state == "已作答"
    # 第 2、3 题：未作答
    for index in (1, 2):
        question = report.questions[index]
        assert question.answer_state == "未作答"
        assert question.answer == ""
        assert question.followup_list == []


def test_missing_followup_is_shown_as_pending_not_fabricated():
    state = start_interview(InterviewState(interview_id="no-followup"))
    state = submit_main_answer(state, "用过")  # 含糊主答，进入追问但还没追答
    # 不提交追答，直接结束
    state = end_interview(state)

    report = generate_report(state)

    q1 = report.questions[0]
    assert q1.answer == "用过"
    assert q1.answer_state == "待追问"
    assert len(q1.followup_list) == 1
    assert q1.followup_list[0]["state"] == "pending"
    assert q1.followup_list[0]["ans"] == ""


def test_report_is_deterministic_for_same_state():
    state = full_interview()

    first = generate_report(state)
    second = generate_report(state)

    assert first == second


def test_generating_report_does_not_mutate_original_state():
    state = full_interview()
    snapshot = deepcopy(state)

    generate_report(state)

    assert state == snapshot
