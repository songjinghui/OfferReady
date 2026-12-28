import { useState, useRef, useEffect, useCallback } from "react";
import { sseStream } from "./sseSteam";

/**
 * 模拟后端 FakeLLM 产出的事件类型。
 * 真实场景下这些事件来自 HTTP 流，这里用本地字节流模拟。
 */
type MockEvent =
  | { type: "delta"; text: string }
  | { type: "done" }
  | { type: "error"; message: string }
  | { type: "tool_start"; toolName: string; toolCallId: string }
  | { type: "tool_end"; toolCallId: string; text: string };


/**
 * 把模拟事件列表编码成 SSE 文本。
 * 这一步对应「后端把 FakeLLM 事件列表写成 SSE 响应体」。
 */
function encodeMockEvents(events: MockEvent[]): Uint8Array {
  const sseText =
    events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}`).join("\n\n") +
    "\n\n";
  return new TextEncoder().encode(sseText);
}

/**
 * 把字节数组包装成异步生成器，按 chunkSize 逐段吐出，每段之间加 delay 模拟真实网络延迟。
 * 真实场景下这个位置就是 fetch 的 response.body（ReadableStream）。
 */
async function* mockByteStream(
  bytes: Uint8Array,
  chunkSize = 8,
  delayMs = 100
): AsyncGenerator<Uint8Array> {
  for (let i = 0; i < bytes.length; i += chunkSize) {
    yield bytes.slice(i, i + chunkSize);
    // 模拟真实网络分片间隔，让用户能看到逐字流出效果
    if (delayMs > 0 && i + chunkSize < bytes.length) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

export interface UseInterviewStreamResult {
  /** 累积的回答文本 */
  text: string;
  /** 生成是否完成 */
  isDone: boolean;
  /** 生成是否出错（error 事件到达） */
  isError: boolean;
  /** 工具调用状态行（与回答正文分离），如「🔧 正在查询题库依据…」 */
  toolStatus: string;
  /** React 提交次数基线（每次 setText 触发的 re-render 次数） */
  renderCount: number;
  /** 滚动容器 ref：页面把它绑到流式展示区的 DOM 上，hook 内部控制跟随 */
  scrollRef: React.RefObject<HTMLDivElement | null>;
  /** 滚动事件回调：页面把它绑到流式展示区的 onScroll 上 */
  handleScroll: () => void;
  /** 发起生成 */
  start: () => void;
  /** 停止生成 */
  stop: () => void;
  /** 整体重试：清空 state 重新拉全量 */
  retry: () => void;
}

/**
 * 面试回答流式生成 hook。
 *
 * 核心机制：
 * 1. 请求标识 reqIdRef：每次 start 递增，迟到的旧请求结果被丢弃
 * 2. AbortController：stop() 或切会话时中断生成
 * 3. useEffect 清理：sessionId 变化时停掉旧生成
 *
 * 解析细节（分包、buffer、decode）全部藏在 sseStream 生成器里，
 * hook 只消费「逐个到达的事件」。
 */
export function useInterviewStream(sessionId: string): UseInterviewStreamResult {
  const [text, setText] = useState("");
  const [isDone, setIsDone] = useState(false);
  const [isError, setIsError] = useState(false);
  const [toolStatus, setToolStatus] = useState("");
  const [renderCount, setRenderCount] = useState(0);

  // 请求标识：每次 start 递增，用于判断结果是否过期
  const reqIdRef = useRef(0);
  // AbortController：用于 stop() 和切会话时中断
  const abortRef = useRef<AbortController | null>(null);
  // renderCount 基线：用 ref 避免在异步循环中引用旧 state
  const renderCountRef = useRef(0);
  // 滚动容器 ref：绑定到流式展示区 DOM
  const scrollRef = useRef<HTMLDivElement | null>(null);
  // 用户是否手动上滑（上滑后停止跟随）
  const stickToBottomRef = useRef(true);

  // 切会话时停掉旧生成
  useEffect(() => {
    stickToBottomRef.current = true;
    return () => {
      abortRef.current?.abort();
    };
  }, [sessionId]);

  // 滚动跟随逻辑：生成中且用户未上滑 → 自动滚到底部
  useEffect(() => {
    if (isDone || isError) return;
    if (!stickToBottomRef.current) return;
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [text, isDone, isError]);

  // 用户手动滚动监听：判断是否上滑离开底部
  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const threshold = 80; // 离底部 80px 内视为"在底部"
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < threshold;
    stickToBottomRef.current = atBottom;
  }, []);

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const start = useCallback(() => {
    // 新请求：编号+1，创建新的 AbortController
    reqIdRef.current += 1;
    const myReqId = reqIdRef.current;
    abortRef.current = new AbortController();
    const controller = abortRef.current;

    // 重置状态
    setText("");
    setIsDone(false);
    setIsError(false);
    setToolStatus("");
    stickToBottomRef.current = true;
    renderCountRef.current = 0;
    setRenderCount(0);

    // --- 模拟后端事件流（长回答固定分片回放）---
    const longAnswer = "这是一段用于性能基线测量的长回答文本。我们需要模拟真实面试场景中 AI 面试官给出的详细分析，包含多个段落和技术细节，以此触发足够多次的 delta 分片和 React re-render，为后续性能优化提供可量化的对比基准。".repeat(3);
    const chunkSize = 8;
    const mockEvents: MockEvent[] = [
      { type: "tool_start", toolName: "query_question_evidence", toolCallId: "tool-1" },
      { type: "tool_end", toolCallId: "tool-1", text: "返回3条题库依据（模拟）" },
    ];
    // 按固定 chunkSize 切分长文本
    for (let i = 0; i < longAnswer.length; i += chunkSize) {
      mockEvents.push({ type: "delta", text: longAnswer.slice(i, i + chunkSize) });
    }
    mockEvents.push({ type: "done" });
    const bytes = encodeMockEvents(mockEvents);

    // 将来接真实 fetch：
    //   const response = await fetch("/api/interview/stream");
    //   for await (const e of sseStream(response.body)) { ... }
    // 现在用 mockByteStream 模拟 response.body：
    void (async () => {
      for await (const e of sseStream(mockByteStream(bytes))) {
        // 过期请求或已取消：直接丢弃，不更新状态
        if (reqIdRef.current !== myReqId || controller.signal.aborted) return;

        if (e.event === "delta") {
          const payload = JSON.parse(e.data) as { text: string };
          setText((t) => t + payload.text);
          // 基线统计：每次 delta 到达计一次 re-render
          renderCountRef.current += 1;
          setRenderCount(renderCountRef.current);
        } else if (e.event === "done") {
          setIsDone(true);
        } else if (e.event === "error") {
          // 错误事件：标记 error 状态，UI 显示重试按钮
          setIsError(true);
        } else if (e.event === "tool_start") {
          // 工具调用开始：更新独立的状态行，不污染回答正文
          const payload = JSON.parse(e.data) as { toolName: string; toolCallId: string };
          setToolStatus(`🔧 正在调用 ${payload.toolName}…`);
        } else if (e.event === "tool_end") {
          // 工具调用结束：状态行更新为完成
          const payload = JSON.parse(e.data) as { toolCallId: string; text: string };
          setToolStatus(`✅ 工具已返回：${payload.text}`);
        }
      }
    })();
  }, [sessionId]);

  const retry = useCallback(() => {
    // 整体重试：直接调 start，清空 state 重新拉全量
    start();
  }, [start]);

  return {
    text,
    isDone,
    isError,
    toolStatus,
    renderCount,
    scrollRef,
    start,
    stop,
    retry,
    handleScroll,
  };
}
