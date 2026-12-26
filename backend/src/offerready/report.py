"""逐题报告生成。

纯函数：相同输入必须得到相同输出，不修改传入的面试状态。
未作答的题目也要出现在报告中，不能因为不在 responses 里就漏掉。
直接复用 interview.QuestionReport，不再定义第二套视图类型。
"""

from dataclasses import dataclass

from offerready.interview import INTERVIEW_QUESTIONS, InterviewState, QuestionReport


@dataclass(frozen=True)
class InterviewReport:
    interview_id: str
    total_questions: int
    current_question: int
    current_state: str
    questions: list[QuestionReport]


def _find_report(
    state: InterviewState,
    question_id: int,
) -> QuestionReport | None:
    for report in state.responses:
        if report.question_id == question_id:
            return report
    return None


def _build_unanswered_report(question_index: int) -> QuestionReport:
    """不在 responses 里的题：从固定题目快照生成未作答报告。"""
    snapshot = INTERVIEW_QUESTIONS[question_index - 1]
    return QuestionReport(
        question_id=question_index,
        question=snapshot["text"],
        answer="",
        followup_list=[],
        answer_state="未作答",
    )


def generate_report(state: InterviewState) -> InterviewReport:
    """基于面试状态生成逐题报告，不修改原状态。"""
    question_views: list[QuestionReport] = []

    for index in range(1, state.total_questions + 1):
        existing = _find_report(state, index)
        if existing is None:
            question_views.append(_build_unanswered_report(index))
            continue

        # 判断回答状态：还有 pending 追问就是"待追问"，否则"已作答"。
        answer_state = "待追问" if any(
            item["state"] == "pending" for item in existing.followup_list
        ) else "已作答"

        # 用 replace 生成新对象，不原地修改传入的 existing。
        updated = QuestionReport(
            question_id=existing.question_id,
            question=existing.question,
            answer=existing.answer,
            followup_list=existing.followup_list,
            answer_state=answer_state,
        )
        question_views.append(updated)

    return InterviewReport(
        interview_id=state.interview_id,
        total_questions=state.total_questions,
        current_question=state.current_question,
        current_state=state.current_state.value,
        questions=question_views,
    )
