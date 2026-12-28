/**
 * 分包扰动实验
 *
 * 验证目标：固定长回答文本不变，改变 delta 分片大小（8 字/片 vs 13 字/片），
 * 最终拼接文本必须逐字符一致。
 *
 * 意义：证明 SSE 解析器对任意分包鲁棒，事件边界只由空行 \n\n 决定，
 * 与分片大小无关。
 */
import assert from "node:assert/strict";
import test from "node:test";
import { sseStream } from "../src/lib/sseSteam.ts";

/**
 * 把 delta 事件列表编码成 SSE 文本（与 useInterviewStream 里的 encodeMockEvents 同构）。
 */
function encodeDeltaEvents(deltas: string[]): Uint8Array {
  const events = deltas.map((text) => ({ type: "delta", text }));
  const sseText =
    events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}`).join("\n\n") +
    "\n\n";
  return new TextEncoder().encode(sseText);
}

/**
 * 把字节数组按指定 chunkSize 逐段吐出（模拟真实网络分包）。
 */
async function* chunkBytes(
  bytes: Uint8Array,
  chunkSize: number
): AsyncGenerator<Uint8Array> {
  for (let i = 0; i < bytes.length; i += chunkSize) {
    yield bytes.slice(i, i + chunkSize);
  }
}

/**
 * 把 SSE 流的所有 delta 事件拼接成完整文本。
 */
async function collectDeltaText(
  byteStream: AsyncGenerator<Uint8Array>
): Promise<string> {
  let result = "";
  for await (const event of sseStream(byteStream)) {
    if (event.event === "delta") {
      const payload = JSON.parse(event.data) as { text: string };
      result += payload.text;
    }
  }
  return result;
}

// 固定长回答文本（与 useInterviewStream 里的 longAnswer 同构）
const longAnswer =
  "这是一段用于性能基线测量的长回答文本。我们需要模拟真实面试场景中 AI 面试官给出的详细分析，包含多个段落和技术细节，以此触发足够多次的 delta 分片和 React re-render，为后续性能优化提供可量化的对比基准。".repeat(3);

test("分包扰动：8 字/片 vs 13 字/片，最终拼接文本逐字符一致", async () => {
  // 按 8 字/片切分
  const deltas8: string[] = [];
  for (let i = 0; i < longAnswer.length; i += 8) {
    deltas8.push(longAnswer.slice(i, i + 8));
  }

  // 按 13 字/片切分
  const deltas13: string[] = [];
  for (let i = 0; i < longAnswer.length; i += 13) {
    deltas13.push(longAnswer.slice(i, i + 13));
  }

  const bytes8 = encodeDeltaEvents(deltas8);
  const bytes13 = encodeDeltaEvents(deltas13);

  const text8 = await collectDeltaText(chunkBytes(bytes8, 8));
  const text13 = await collectDeltaText(chunkBytes(bytes13, 13));

  // 核心断言：逐字符一致
  assert.equal(text8, longAnswer);
  assert.equal(text13, longAnswer);
  assert.equal(text8, text13);
});

test("分包扰动：极端分片（1 字节/片）也能正确拼接", async () => {
  const deltas: string[] = [];
  for (let i = 0; i < longAnswer.length; i += 8) {
    deltas.push(longAnswer.slice(i, i + 8));
  }

  const bytes = encodeDeltaEvents(deltas);
  const text = await collectDeltaText(chunkBytes(bytes, 1));

  assert.equal(text, longAnswer);
});
