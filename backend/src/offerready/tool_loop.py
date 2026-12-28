"""ReAct 工具循环。

边界：
- 只注册一个只读工具 query_question_evidence。
- handler 不修改状态、不访问网络，输入 question 返回模拟依据。
- 重复调用保护（连续相同签名拒绝）+ max_steps 截断标记。
"""

import json

from offerready.llm import FakeLLMConfig, stream_response, EventType

# 工具注册表：key 是工具名字符串
TOOL_REGISTRY = {
    "query_question_evidence": {
        "schema": {"question": str},
        "handler": lambda args: {"evidence": f"题库依据：关于「{args['question']}」的模拟条目 3 条"},
    }
}


def call_signature(tool_name, args):
    """生成可比对的调用签名：嵌套 dict 按 key 排序，list 保持原序。"""
    serialized = json.dumps(args, sort_keys=True, ensure_ascii=False)
    return f"{tool_name}:{serialized}"


def check_tool_schema(tool, args):
    """校验必填参数是否存在且类型正确。"""
    schema = tool["schema"]
    for key, expected_type in schema.items():
        if key not in args:
            return False
        if not isinstance(args[key], expected_type):
            return False
    return True


def tool_loop(tool_name, args, tool_call_id):
    """执行单个工具调用，返回结构化结果。

    返回字段统一带 tool_call_id，供前端配对 start/end 事件。
    """
    if tool_name not in TOOL_REGISTRY:
        return {
            "error": "unknown tool",
            "tool_name": tool_name,
            "tool_call_id": tool_call_id,
        }

    tool = TOOL_REGISTRY[tool_name]

    if not check_tool_schema(tool, args):
        return {
            "error": "invalid params",
            "tool_name": tool_name,
            "tool_call_id": tool_call_id,
        }

    result = tool["handler"](args)
    return {
        "result": result,
        "tool_name": tool_name,
        "tool_call_id": tool_call_id,
    }


def ReAct_loop(session_id, question, max_steps=5, force_tool_each_step=False):
    """ReAct 循环：FakeLLM 发事件 → 检测 tool_start → 真实执行 → 喂回结果 → 继续生成。

    参数：
        session_id: 会话 ID
        question: 用户原始问题（作为工具调用参数）
        max_steps: 最大循环步数
        force_tool_each_step: 每轮都触发工具调用（用于测试重复保护）

    保护机制：
    1. 重复调用保护：连续两轮相同签名 → 拒绝并停止
    2. max_steps 截断：到达上限追加 truncated 标记

    循环语义：
    - done 事件不立即 return，而是标记本轮生成结束
    - 继续下一轮，直到重复保护触发或 max_steps 到达
    """
    messages = []
    call_history = []

    for step in range(max_steps):
        config = FakeLLMConfig(
            session_id=session_id,
            response_text=f"关于「{question}」的分析回答（第 {step+1} 轮）",
            call_tool=force_tool_each_step or (step == 0),
        )
        events = stream_response(config)

        for event in events:
            if event.type == EventType.TOOL_START:
                args = {"question": question}
                signature = call_signature(event.tool_name, args)

                # 重复调用保护：与上一轮签名相同则拒绝
                if call_history and call_history[-1] == signature:
                    messages.append({
                        "type": "tool_result",
                        "error": "duplicate call blocked",
                        "tool_name": event.tool_name,
                        "tool_call_id": event.tool_call_id,
                    })
                    return messages

                call_history.append(signature)
                tool_result = tool_loop(
                    tool_name=event.tool_name,
                    args=args,
                    tool_call_id=event.tool_call_id,
                )
                messages.append({"type": "tool_result", **tool_result})

            elif event.type == EventType.DELTA:
                messages.append({"type": "delta", "text": event.text})

            elif event.type == EventType.DONE:
                # done 只标记本轮结束，不立即 return
                pass

    # max_steps 到达上限，追加截断标记
    messages.append({"type": "truncated", "reason": "max_steps reached"})
    return messages
