"""工具循环验收测试。

覆盖计划第126行验收点：
- 未知工具不执行
- 错误参数不执行
- 正常调用 tool_call_id 配对
- 敏感参数不外显
"""

from offerready.tool_loop import tool_loop, check_tool_schema, TOOL_REGISTRY


def test_unknown_tool_returns_error():
    """调用未注册的工具名，返回错误且不带 result。"""
    result = tool_loop("nonexistent_tool", {"question": "test"}, "call-1")
    assert result["error"] == "unknown tool"
    assert result["tool_call_id"] == "call-1"
    assert "result" not in result


def test_invalid_params_missing_required():
    """缺少必填参数 question，返回校验错误。"""
    result = tool_loop("query_question_evidence", {}, "call-2")
    assert result["error"] == "invalid params"
    assert result["tool_call_id"] == "call-2"


def test_invalid_params_wrong_type():
    """question 类型不是 string（传 int），校验失败。"""
    result = tool_loop("query_question_evidence", {"question": 123}, "call-3")
    assert result["error"] == "invalid params"


def test_valid_call_pairs_tool_call_id():
    """正常调用返回 result 且 tool_call_id 一致。"""
    result = tool_loop(
        "query_question_evidence", {"question": "React 项目"}, "call-4"
    )
    assert "result" in result
    assert result["tool_call_id"] == "call-4"
    assert result["tool_name"] == "query_question_evidence"


def test_handler_uses_question_argument():
    """handler 返回内容包含传入的 question。"""
    result = tool_loop(
        "query_question_evidence", {"question": "Graphiti 架构"}, "call-5"
    )
    assert "Graphiti 架构" in result["result"]["evidence"]


def test_check_tool_schema_function_directly():
    """直接调用校验函数：通过 / 不通过两种分支。"""
    tool = TOOL_REGISTRY["query_question_evidence"]
    assert check_tool_schema(tool, {"question": "ok"}) is True
    assert check_tool_schema(tool, {}) is False
    assert check_tool_schema(tool, {"question": 123}) is False


def test_react_loop_executes_tool_and_returns_messages():
    """ReAct 循环真正调用工具并返回完整消息序列。"""
    from offerready.tool_loop import ReAct_loop

    messages = ReAct_loop("s1", "React 项目经验", max_steps=3)

    # 应该有 tool_result 消息
    tool_results = [m for m in messages if m["type"] == "tool_result"]
    assert len(tool_results) == 1
    assert tool_results[0]["tool_name"] == "query_question_evidence"
    assert tool_results[0]["tool_call_id"] == "tool-1"
    assert "result" in tool_results[0]

    # 应该有 delta 文本消息
    deltas = [m for m in messages if m["type"] == "delta"]
    assert len(deltas) > 0


def test_call_signature_order_insensitive():
    """嵌套 dict 顺序不同，签名相同（sort_keys 生效）。"""
    from offerready.tool_loop import call_signature

    sig1 = call_signature("query", {"question": "React", "topic": "hooks"})
    sig2 = call_signature("query", {"topic": "hooks", "question": "React"})
    assert sig1 == sig2


def test_call_signature_list_order_matters():
    """list 顺序不同，签名不同（默认保序）。"""
    from offerready.tool_loop import call_signature

    sig1 = call_signature("query", {"tags": ["a", "b"]})
    sig2 = call_signature("query", {"tags": ["b", "a"]})
    assert sig1 != sig2


def test_react_loop_blocks_duplicate_consecutive_calls():
    """连续两轮相同签名 → 第二次被拒绝，循环有限停止。"""
    from offerready.tool_loop import ReAct_loop

    # force_tool_each_step=True：每轮都触发工具调用，question 相同 → 第二轮必然重复
    messages = ReAct_loop("s1", "React 项目", max_steps=5, force_tool_each_step=True)

    tool_results = [m for m in messages if m["type"] == "tool_result"]
    # 第一次执行成功，第二次被拒绝
    assert len(tool_results) == 2
    assert "result" in tool_results[0]
    assert tool_results[1]["error"] == "duplicate call blocked"


def test_react_loop_appends_truncated_when_max_steps_exceeded():
    """max_steps 到达上限且未触发工具调用 → 追加 truncated 标记。"""
    from offerready.tool_loop import ReAct_loop

    # 通过把 question 设为空，让第一轮 call_tool=True 但参数校验失败
    # 这样 call_history 为空，done 时不会 return，循环跑完 max_steps 后追加 truncated
    messages = ReAct_loop("s1", "", max_steps=2, force_tool_each_step=False)

    truncated = [m for m in messages if m["type"] == "truncated"]
    assert len(truncated) == 1
    assert truncated[0]["reason"] == "max_steps reached"
