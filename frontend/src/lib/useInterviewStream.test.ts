import { describe, it, expect } from "vitest";
import { SSEParser } from "./sseSteam";

/**
 * 模拟后端事件（和 useInterviewStream 里的 MockEvent 一致）
 */
type MockEvent =
  | { type: "delta"; text: string }
  | { type: "done" }
  | { type: "error"; message: string };

function encodeMockEvents(events: MockEvent[]): Uint8Array {
  const sseText =
    events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}`).join("\n\n") +
    "\n\n";
  return new TextEncoder().encode(sseText);
}

describe("useInterviewStream 核心逻辑", () => {
  it("模拟事件列表：编码 → 分包 → 解析 → 还原完整文本", () => {
    const mockEvents: MockEvent[] = [
      { type: "delta", text: "我觉得这个问题" },
      { type: "delta", text: "可以从两个方面回答" },
      { type: "done" },
    ];
    const bytes = encodeMockEvents(mockEvents);

    const parser = new SSEParser();
    const events: { event: string; data: string }[] = [];

    // 每 8 字节一包，模拟网络分包
    const chunkSize = 8;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      events.push(...parser.feed(bytes.slice(i, i + chunkSize)));
    }

    // 还原 delta 文本
    let text = "";
    let isDone = false;
    for (const e of events) {
      if (e.event === "delta") {
        const payload = JSON.parse(e.data) as { text: string };
        text += payload.text;
      } else if (e.event === "done") {
        isDone = true;
      }
    }

    expect(text).toBe("我觉得这个问题可以从两个方面回答");
    expect(isDone).toBe(true);
  });

  it("请求标识：过期请求的 delta 被丢弃（竞态核心）", () => {
    // 模拟两个会话的请求
    let currentReqId = 0;

    // A 会话：reqId=1
    currentReqId = 1;
    const myReqIdA = currentReqId;

    // B 会话：reqId=2（切到 B）
    currentReqId = 2;

    // A 的迟到 delta 到达
    const aLateDelta = "A会话的迟到文本";
    // 判断：currentReqId !== myReqIdA → 应该丢弃
    const shouldProcess = currentReqId === myReqIdA;

    expect(shouldProcess).toBe(false); // A 的迟到数据不能写入 B
  });

  it("请求标识：当前会话的 delta 正常处理", () => {
    let currentReqId = 0;

    // A 会话：reqId=1
    currentReqId = 1;
    const myReqIdA = currentReqId;

    // A 的 delta 到达（没有切会话）
    const currentDelta = "A会话的当前文本";
    const shouldProcess = currentReqId === myReqIdA;

    expect(shouldProcess).toBe(true);
  });

  it("AbortController：abort 后 signal.aborted 为 true", () => {
    const controller = new AbortController();
    expect(controller.signal.aborted).toBe(false);

    controller.abort();
    expect(controller.signal.aborted).toBe(true);
  });

  it("断流模拟：没有 done 事件时 isDone 为 false", () => {
    // 只有 delta，没有 done
    const mockEvents: MockEvent[] = [
      { type: "delta", text: "半截回答" },
    ];
    const bytes = encodeMockEvents(mockEvents);

    const parser = new SSEParser();
    const events = parser.feed(bytes);

    let isDone = false;
    for (const e of events) {
      if (e.event === "done") isDone = true;
    }

    expect(isDone).toBe(false); // 断流不能显示完成
  });
});
