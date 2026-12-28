from offerready.llm import EventType, FakeLLMConfig, stream_response


def test_delta_splits_text_into_chunks():
    config = FakeLLMConfig(session_id="s1", response_text="0123456789abcd", delta_chunk=4)
    events = stream_response(config)

    deltas = [e for e in events if e.type == EventType.DELTA]
    assert [e.text for e in deltas] == ["0123", "4567", "89ab", "cd"]


def test_normal_flow_ends_with_done_and_no_suggestion():
    config = FakeLLMConfig(session_id="s1", response_text="正常回答内容")
    events = stream_response(config)

    assert events[-1].type == EventType.DONE
    assert events[-1].question_index == 0
    assert events[-1].is_followup is False


def test_trigger_followup_sets_done_flag():
    config = FakeLLMConfig(session_id="s1", response_text="含糊回答", trigger_followup=True)
    events = stream_response(config)

    done = events[-1]
    assert done.type == EventType.DONE
    assert done.is_followup is True


def test_extra_question_carries_over_bound_index():
    """模型越界请求第4题：done 事件携带 question_index=4，供状态机拒绝。"""
    config = FakeLLMConfig(session_id="s1", response_text="回答", extra_question=4)
    events = stream_response(config)

    done = events[-1]
    assert done.question_index == 4


def test_extra_followup_carries_over_bound_index():
    """模型越界请求第2次追问：done 事件携带 followup_index=2。"""
    config = FakeLLMConfig(session_id="s1", response_text="回答", extra_followup=2)
    events = stream_response(config)

    done = events[-1]
    assert done.followup_index == 2
    assert done.is_followup is True


def test_tool_call_emits_start_and_end_paired():
    config = FakeLLMConfig(session_id="s1", response_text="回答", call_tool=True)
    events = stream_response(config)

    starts = [e for e in events if e.type == EventType.TOOL_START]
    ends = [e for e in events if e.type == EventType.TOOL_END]
    assert len(starts) == 1
    assert len(ends) == 1
    assert starts[0].tool_call_id == ends[0].tool_call_id == "tool-1"
    assert starts[0].tool_name == "query_question_evidence"


def test_error_before_done_replaces_done():
    """断流/异常场景：error 后不再发 done。"""
    config = FakeLLMConfig(
        session_id="s1", response_text="回答", error_before_done="连接中断"
    )
    events = stream_response(config)

    assert events[-1].type == EventType.ERROR
    assert events[-1].error == "连接中断"
    assert not any(e.type == EventType.DONE for e in events)


def test_events_are_deterministic():
    """纯函数约定：相同配置产生相同事件序列。"""
    config = FakeLLMConfig(session_id="s1", response_text="可重复内容", call_tool=True)
    first = stream_response(config)
    second = stream_response(config)
    assert first == second
