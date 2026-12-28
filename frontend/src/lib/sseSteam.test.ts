import { describe, it, expect } from "vitest";
import { SSEParser } from "./sseSteam";

const encode = (s: string) => new TextEncoder().encode(s);

describe("SSEParser", () => {
  // --- 基础解析 ---

  it("单事件：data 原样返回，event 默认 message", () => {
    const parser = new SSEParser();
    const events = parser.feed(encode("data: 你好世界\n\n"));
    expect(events).toEqual([{ event: "message", data: "你好世界" }]);
  });

  it("event: 行覆盖默认事件名", () => {
    const parser = new SSEParser();
    const events = parser.feed(encode("event: delta\ndata: 你好\n\n"));
    expect(events).toEqual([{ event: "delta", data: "你好" }]);
  });

  it("同包两事件：一次 feed 返回两个", () => {
    const parser = new SSEParser();
    const events = parser.feed(encode("data: a\n\ndata: b\n\n"));
    expect(events).toEqual([
      { event: "message", data: "a" },
      { event: "message", data: "b" },
    ]);
  });

  it("多行 data：同一事件块内用 \\n 拼接", () => {
    const parser = new SSEParser();
    const events = parser.feed(encode("data: 行1\ndata: 行2\n\n"));
    expect(events).toEqual([{ event: "message", data: "行1\n行2" }]);
  });

  // --- 跨包场景 ---

  it("事件跨包：第一个 chunk 不完整，等第二包拼出", () => {
    const parser = new SSEParser();
    expect(parser.feed(encode("data: 你"))).toEqual([]);
    expect(parser.feed(encode("好\n\n"))).toEqual([
      { event: "message", data: "你好" },
    ]);
  });

  it("中文 UTF-8 截断：汉字被切成两半不乱码", () => {
    const parser = new SSEParser();
    const bytes = encode("data: 你好\n\n"); // 6 字节中文
    const half = Math.ceil(bytes.length / 2);
    expect(parser.feed(bytes.slice(0, half))).toEqual([]);
    expect(parser.feed(bytes.slice(half))).toEqual([
      { event: "message", data: "你好" },
    ]);
  });

  it("CRLF 分隔兼容", () => {
    const parser = new SSEParser();
    const events = parser.feed(encode("data: x\r\n\r\n"));
    expect(events).toEqual([{ event: "message", data: "x" }]);
  });

  // --- 断流场景 ---

  it("断流无结束事件：不推完成事件", () => {
    const parser = new SSEParser();
    // 只有 data: 没有 \n\n，事件没收完
    expect(parser.feed(encode("data: 半截回答"))).toEqual([]);
  });

  it("data 含冒号和空格：只去掉 data: 后的一个空格", () => {
    const parser = new SSEParser();
    const events = parser.feed(encode('data: {"url": "http://x"}\n\n'));
    expect(events).toEqual([{ event: "message", data: '{"url": "http://x"}' }]);
  });
});
