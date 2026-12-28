"""面试状态与提交规则。

只实现纯状态转换：不接 FastAPI、不读写文件、不访问数据库。
所有更新都必须返回新对象，不能原地修改传入的 state 或 responses。
"""

from dataclasses import dataclass, field, replace
from enum import StrEnum


class InterviewPhase(StrEnum):
    START = "startInterview"
    MAIN_ANSWER = "interviewQuestion"
    FOLLOWUP_ANSWER = "followupQuestion"
    ENDED = "endInterview"


# 固定题目快照：后端持有，进入追问时自动填充 followup_list 的 question 文本。
INTERVIEW_QUESTIONS: list[dict[str, str]] = [
    {
        "id": "q1",
        "text": "Python 中列表和字典分别适合保存什么数据？",
        "followup": "请结合一个具体使用场景，说明你会怎样选择列表或字典。",
    },
    {
        "id": "q2",
        "text": "为什么程序重启后，只保存当前题号还不够？",
        "followup": "除了题号，还需要恢复哪些状态才能继续原来的面试？",
    },
    {
        "id": "q3",
        "text": "你会怎样测试一个空 JD 输入？",
        "followup": "你会怎样确认空 JD 没有创建残缺会话或存档？",
    },
]


@dataclass
class QuestionReport:
    """单题报告：主答、追问记录列表、回答状态。"""

    question_id: int
    question: str
    answer: str
    followup_list: list[dict[str, str]] = field(default_factory=list)
    answer_state: str = ""

    @staticmethod
    def build(question_index: int, answer: str) -> "QuestionReport":
        snapshot = INTERVIEW_QUESTIONS[question_index - 1]
        return QuestionReport(
            question_id=question_index,
            question=snapshot["text"],
            answer=answer,
            followup_list=[],
            answer_state="main",
        )


@dataclass(frozen=True)
class InterviewState:
    interview_id: str
    current_state: InterviewPhase = InterviewPhase.START
    current_question: int = 1
    total_questions: int = 3
    current_followup_question: int = 0
    responses: list[QuestionReport] = field(default_factory=list)
    failure_reason: str = ""

    @property
    def is_end(self) -> bool:
        return self.current_state == InterviewPhase.ENDED


def _find_report(state: InterviewState, question_id: int) -> QuestionReport | None:
    for report in state.responses:
        if report.question_id == question_id:
            return report
    return None


def _upsert_report(
    state: InterviewState,
    report: QuestionReport,
) -> list[QuestionReport]:
    """不可变更新：用新列表替换对应题目的报告。"""
    if _find_report(state, report.question_id) is None:
        return [*state.responses, report]
    return [
        *[item for item in state.responses if item.question_id != report.question_id],
        report,
    ]


def start_interview(state: InterviewState) -> InterviewState:
    if state.current_state != InterviewPhase.START:
        return replace(state, failure_reason="仅在起始态可以开始面试")
    return replace(state, current_question=1, current_state=InterviewPhase.MAIN_ANSWER, failure_reason="")


def advance_question(
    state: InterviewState,
    responses: list[QuestionReport],
) -> InterviewState:
    if state.current_question >= state.total_questions:
        return replace(
            state,
            current_state=InterviewPhase.ENDED,
            current_followup_question=0,
            responses=responses,
        )
    return replace(
        state,
        current_question=state.current_question + 1,
        current_followup_question=0,
        current_state=InterviewPhase.MAIN_ANSWER,
        responses=responses,
    )


def submit_main_answer(state: InterviewState, answer: str) -> InterviewState:
    answer = answer.strip()
    if state.current_state != InterviewPhase.MAIN_ANSWER:
        return replace(state, failure_reason="当前不是主答态")
    if state.is_end or not answer:
        return replace(state, failure_reason="已结束或回答为空")

    report = QuestionReport.build(state.current_question, answer)
    if len(answer) < 10:
        # 含糊主答：进入追问，先插入一条 pending 追问记录。
        snapshot = INTERVIEW_QUESTIONS[state.current_question - 1]
        report.followup_list.append(
            {
                "question": snapshot["followup"],
                "ans": "",
                "state": "pending",
            }
        )
        return replace(
            state,
            current_state=InterviewPhase.FOLLOWUP_ANSWER,
            current_followup_question=1,
            responses=_upsert_report(state, report),
        )

    return advance_question(state, _upsert_report(state, report))


def submit_followup_answer(state: InterviewState, answer: str) -> InterviewState:
    answer = answer.strip()
    if state.current_state != InterviewPhase.FOLLOWUP_ANSWER:
        return replace(state, failure_reason="当前不是追答态")
    if state.is_end or not answer:
        return replace(state, failure_reason="已结束或回答为空")
    report = _find_report(state, state.current_question)
    if report is None or not report.followup_list:
        return replace(state, failure_reason="当前题目没有待回答的追问")

    updated_followup_list = [
        *[
            {**item, "ans": answer, "state": "answered"}
            if item["state"] == "pending"
            else item
            for item in report.followup_list
        ]
    ]
    updated_report = replace(report, followup_list=updated_followup_list)
    return advance_question(state, _upsert_report(state, updated_report))


def end_interview(state: InterviewState) -> InterviewState:
    if state.is_end:
        return replace(state, failure_reason="面试已结束")
    return replace(state, current_state=InterviewPhase.ENDED, failure_reason="")


def consume_model_done(
    state: InterviewState,
    question_index: int = 0,
    followup_index: int = 0,
    is_followup: bool = False,
) -> InterviewState:
    """裁决 FakeLLM done 事件携带的「下一步建议」是否被接受。

    规则（计划第123行）：
    - 已结束态：拒绝任何建议
    - 模型要求跳到 question_index：超出 total_questions 或小于1 时拒绝
    - 模型要求第 followup_index 次追问：每题最多1次追问，followup_index > 1 时拒绝
    - 合法建议：清空 failure_reason，返回原状态（状态推进仍由 submit_* 函数负责）
    """
    if state.is_end:
        return replace(state, failure_reason="面试已结束，拒绝模型建议")

    if question_index and (question_index < 1 or question_index > state.total_questions):
        return replace(
            state,
            failure_reason=f"模型请求越界题号 {question_index}（共 {state.total_questions} 题）",
        )

    if followup_index and followup_index > 1:
        return replace(
            state,
            failure_reason=f"模型请求第 {followup_index} 次追问，每题最多 1 次",
        )

    if is_followup and state.current_state != InterviewPhase.MAIN_ANSWER:
        return replace(state, failure_reason="仅主答态可以触发追问")

    return replace(state, failure_reason="")
