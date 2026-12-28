export interface SSEEvent {
  event: string;
  data: string;
}

/**
 * 解析一个完整事件块（已按空行切出，内部可能有多行）。
 * 返回 null 表示这个块没有 data 行，不算有效事件。
 */
function parseBlock(block: string): SSEEvent | null {
  let event = "message"; // 默认事件名
  const dataLines: string[] = [];

  for (const rawLine of block.split("\n")) {
    const line = rawLine.replace(/\r$/, "");
    if (line.startsWith("event:")) {
      event = line.slice("event:".length).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice("data:".length).replace(/^ /, ""));
    }
    // 其他行（空行、注释行）忽略
  }

  if (dataLines.length === 0) return null;
  return { event, data: dataLines.join("\n") };
}

export class SSEParser {
  private decoder = new TextDecoder("utf-8");
  private buffer = "";

  /**
   * 喂入一段字节，返回本次新解析出的完整事件列表。
   * 不完整的尾部留在 buffer，等下一包拼。
   */
  feed(chunk: Uint8Array): SSEEvent[] {
    // stream:true：让 decoder 记住上次没解完的字节（解决中文跨包截断）
    this.buffer += this.decoder.decode(chunk, { stream: true });
    // 归一化换行，统一按空行切事件
    this.buffer = this.buffer.replaceAll("\r\n", "\n");

    const blocks = this.buffer.split("\n\n");
    // 最后一段不完整，留回 buffer
    this.buffer = blocks.pop() || "";

    const events: SSEEvent[] = [];
    for (const block of blocks) {
      if (!block.trim()) continue;
      const parsed = parseBlock(block);
      if (parsed) events.push(parsed);
    }
    return events;
  }

  /** 流结束：丢弃残余 buffer（断流时未完成的事件不显示）。 */
  end(): void {
    this.buffer = "";
  }
}

/**
 * 消费任意字节异步流（真实场景是 response.body，模拟场景是 mockByteStream），
 * 逐段喂给独立 parser，把解析出的事件逐个 yield 出去。
 *
 * feed 的内部细节（分包、buffer、decode）全部藏在这个生成器里，
 * 调用方只关心「逐个拿到事件」。
 */
export async function* sseStream(
  byteStream: AsyncIterable<Uint8Array>
): AsyncGenerator<SSEEvent> {
  const parser = new SSEParser(); // 每次调用独立 parser，多流并行不串
  for await (const chunk of byteStream) {
    yield* parser.feed(chunk);
  }
}
