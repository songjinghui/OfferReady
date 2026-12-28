from copy import deepcopy

import pytest

from offerready.interview import (
    InterviewPhase,
    InterviewState,
    end_interview,
    start_interview,
    submit_followup_answer,
    submit_main_answer,
)


CLEAR_ANSWER = "我会结合数据是否有序以及是否需要按键查找来说明具体使用场景。"
FOLLOWUP_ANSWER = "列表适合按顺序保存数据，字典适合通过键快速查找。"


def make_main_state() -> InterviewState:
    return start_interview(InterviewState(interview_id="test-interview"))


def make_followup_state() -> InterviewState:
    return submit_main_answer(make_main_state(), "用过")


def test_start_enters_first_question_without_mutating_initial_state():
    initial = InterviewState(interview_id="test-interview")
    snapshot = deepcopy(initial)

    started = start_interview(initial)

    assert started.current_state == InterviewPhase.MAIN_ANSWER
    assert started.current_question == 1
    assert started.current_followup_question == 0
    assert started.responses == []
    assert not started.is_end
    assert initial == snapshot
    repeated = start_interview(started)
    assert repeated.failure_reason != ""
    assert repeated.current_state == InterviewPhase.MAIN_ANSWER
    assert repeated.current_question == 1


def test_vague_main_answer_enters_followup_without_changing_question():
    main = make_main_state()
    snapshot = deepcopy(main)
    original_responses = main.responses

    followup = submit_main_answer(main, "  用过  ")

    assert followup.current_state == InterviewPhase.FOLLOWUP_ANSWER
    assert followup.current_question == 1
    assert followup.current_followup_question == 1
    assert len(followup.responses) == 1
    report = followup.responses[0]
    assert report.answer == "用过"
    assert report.followup_list == [
        {
            "question": "请结合一个具体使用场景，说明你会怎样选择列表或字典。",
            "ans": "",
            "state": "pending",
        }
    ]
    assert main == snapshot
    assert original_responses == []
    assert followup.responses is not original_responses


def test_followup_answer_advances_to_second_question_and_keeps_both_answers():
    followup = make_followup_state()
    snapshot = deepcopy(followup)
    original_responses = followup.responses

    next_state = submit_followup_answer(followup, FOLLOWUP_ANSWER)

    assert next_state.current_state == InterviewPhase.MAIN_ANSWER
    assert next_state.current_question == 2
    assert next_state.current_followup_question == 0
    assert len(next_state.responses) == 1
    report = next_state.responses[0]
    assert report.answer == "用过"
    assert report.followup_list == [
        {
            "question": "请结合一个具体使用场景，说明你会怎样选择列表或字典。",
            "ans": FOLLOWUP_ANSWER,
            "state": "answered",
        }
    ]
    assert followup == snapshot
    assert next_state.responses is not original_responses


def test_clear_main_answer_advances_without_followup():
    main = make_main_state()
    snapshot = deepcopy(main)

    next_state = submit_main_answer(main, CLEAR_ANSWER)

    assert next_state.current_state == InterviewPhase.MAIN_ANSWER
    assert next_state.current_question == 2
    assert next_state.current_followup_question == 0
    assert len(next_state.responses) == 1
    report = next_state.responses[0]
    assert report.answer == CLEAR_ANSWER
    assert report.followup_list == []
    assert main == snapshot


def test_third_clear_answer_ends_interview_without_creating_fourth_question():
    state = make_main_state()

    state = submit_main_answer(state, CLEAR_ANSWER)
    assert state.current_question == 2

    state = submit_main_answer(state, CLEAR_ANSWER)
    assert state.current_question == 3

    ended = submit_main_answer(state, CLEAR_ANSWER)

    assert ended.current_state == InterviewPhase.ENDED
    assert ended.current_question == 3
    assert ended.current_followup_question == 0
    assert ended.is_end
    assert len(ended.responses) == 3


@pytest.mark.parametrize("blank_answer", ["", "   ", "\n\t"])
def test_blank_main_answer_returns_original_state(blank_answer: str):
    main = make_main_state()

    result = submit_main_answer(main, blank_answer)

    assert result.current_state == main.current_state
    assert result.current_question == main.current_question
    assert result.responses == main.responses
    assert result.failure_reason != ""


@pytest.mark.parametrize("blank_answer", ["", "   ", "\n\t"])
def test_blank_followup_answer_returns_original_state(blank_answer: str):
    followup = make_followup_state()

    result = submit_followup_answer(followup, blank_answer)

    assert result.current_state == followup.current_state
    assert result.current_question == followup.current_question
    assert result.responses == followup.responses
    assert result.failure_reason != ""


def test_submissions_in_wrong_phase_return_original_state():
    initial = InterviewState(interview_id="test-interview")
    main = make_main_state()

    r1 = submit_main_answer(initial, CLEAR_ANSWER)
    assert r1.failure_reason != ""
    assert r1.current_state == initial.current_state
    assert r1.responses == initial.responses

    r2 = submit_followup_answer(initial, FOLLOWUP_ANSWER)
    assert r2.failure_reason != ""
    assert r2.current_state == initial.current_state

    r3 = submit_followup_answer(main, FOLLOWUP_ANSWER)
    assert r3.failure_reason != ""
    assert r3.current_state == main.current_state
    assert r3.responses == main.responses


def test_end_and_repeated_actions_do_not_change_records():
    main = make_main_state()
    with_answers = submit_main_answer(main, CLEAR_ANSWER)

    ended = end_interview(with_answers)
    snapshot = deepcopy(ended)

    assert ended.current_state == InterviewPhase.ENDED
    assert ended.is_end
    repeated_end = end_interview(ended)
    assert repeated_end.failure_reason != ""
    assert repeated_end.current_state == InterviewPhase.ENDED
    repeat_main = submit_main_answer(ended, CLEAR_ANSWER)
    assert repeat_main.failure_reason != ""
    assert repeat_main.responses == ended.responses
    repeat_followup = submit_followup_answer(ended, FOLLOWUP_ANSWER)
    assert repeat_followup.failure_reason != ""
    assert repeat_followup.responses == ended.responses
    assert ended == snapshot
