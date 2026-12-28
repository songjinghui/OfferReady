"""流式事件与 FakeLLM。

边界（计划第119行）：
- 不接真实模型、不访问网络、不修改 InterviewState。
- 只产出离散的 StreamEvent 序列，供前端解析器和状态机消费。
- 越界行为（第4题、第2次追问、工具超时）由调用方通过 config 显式触发，
  用于验证「模型输出被拒绝」的规则，而不是 FakeLLM 主动破坏状态。
"""

from dataclasses import dataclass, field
from enum import StrEnum
from typing import Iterator


class EventType(StrEnum):
    DELTA = "delta"
    TOOL_START = "tool_start"
    TOOL_END = "tool_end"
    DONE = "done"
    ERROR = "error"


@dataclass(frozen=True)
class StreamEvent:
    """统一流式事件。type 决定其余字段的使用方式。"""

    type: EventType
    session_id: str
    text: str = ""
    tool_name: str = ""
    tool_call_id: str = ""
    error: str = ""
    question_index: int = 0
    followup_index: int = 0
    is_followup: bool = False


@dataclass(frozen=True)
class FakeLLMConfig:
    """控制 FakeLLM 本次产出的行为，按场景显式传入。

    response_text: 主答阶段模型要说的话（会按 delta_chunk 切成多个 delta 事件）。
    delta_chunk: 每个 delta 事件携带的字数，用于模拟分片。
    trigger_followup: 主答后是否触发一次追问建议（正常场景）。
    extra_question: 若 >0，模型会越界请求该题号（用于验证拒绝规则）。
    extra_followup: 若 >0，模型会越界请求该追问序号（用于验证拒绝规则）。
    call_tool: 是否调用「查询题库依据」工具一次。
    error_before_done: 若非空，在 done 前发出 error 事件（用于断流/异常测试）。
    """

    session_id: str
    response_text: str = "这是一个模拟的主答内容，用于验证流式分片与状态机衔接。"
    delta_chunk: int = 8
    trigger_followup: bool = False
    extra_question: int = 0
    extra_followup: int = 0
    call_tool: bool = False
    error_before_done: str = ""


def _split_delta(text: str, chunk: int) -> Iterator[str]:
    """把文本按 chunk 切成分片，模拟流式 delta。"""
    for i in range(0, len(text), chunk):
        yield text[i : i + chunk]


def stream_response(config: FakeLLMConfig) -> list[StreamEvent]:
    """根据配置产出完整事件序列。纯函数，相同输入产生相同输出。

    事件顺序约定：
    1. （可选）tool_start / tool_end
    2. delta 分片（多个）
    3. （可选）追问建议 / 越界建议（通过 done 事件的字段携带）
    4. （可选）error_before_done
    5. done
    """
    events: list[StreamEvent] = []

    if config.call_tool:
        events.append(
            StreamEvent(
                type=EventType.TOOL_START,
                session_id=config.session_id,
                tool_name="query_question_evidence",
                tool_call_id="tool-1",
            )
        )
        events.append(
            StreamEvent(
                type=EventType.TOOL_END,
                session_id=config.session_id,
                tool_name="query_question_evidence",
                tool_call_id="tool-1",
                text="返回3条题库依据（模拟）",
            )
        )

    for piece in _split_delta(config.response_text, config.delta_chunk):
        events.append(
            StreamEvent(
                type=EventType.DELTA,
                session_id=config.session_id,
                text=piece,
            )
        )

    if config.error_before_done:
        events.append(
            StreamEvent(
                type=EventType.ERROR,
                session_id=config.session_id,
                error=config.error_before_done,
            )
        )
        return events

    # done 事件携带模型本次的「下一步建议」，由调用方（状态机）决定是否接受。
    events.append(
        StreamEvent(
            type=EventType.DONE,
            session_id=config.session_id,
            question_index=config.extra_question,
            followup_index=config.extra_followup,
            is_followup=config.trigger_followup or config.extra_followup > 0,
        )
    )
    return events
