import { useState, type FormEvent, useEffect } from "react";
import type { InterviewStateDTO } from "../../api";
import { useInterviewDraft } from "./useInterviewDraft";
import { useInterviewStream } from "../../lib/useInterviewStream";
import { marked } from "marked";

type Props = {
  state: InterviewStateDTO;
  onSubmit: (answer: string) => Promise<void>;
};

export default function FollowupQuestion({ state, onSubmit }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    draft: answer,
    updateDraft,
    discardDraft,
    storageFailed,
  } = useInterviewDraft({
    interviewId: state.interviewId,
    questionId: `q${state.currentQuestion}`,
    kind: "followup",
  });

  // 流式生成区：追问页同样接入，自动触发
  const {
    text: streamText,
    toolStatus,
    isDone,
    isError,
    scrollRef,
    handleScroll,
    start,
    retry,
  } = useInterviewStream(`${state.interviewId}:q${state.currentQuestion}:followup`);
  useEffect(() => {
    start();
  }, [start]);

  // 两段式渲染：生成中纯文本，结束后渲染 Markdown
  const renderedContent = isDone
    ? marked.parse(streamText, { async: false })
    : streamText;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (answer.trim() === "") {
      setError("追答不能为空");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(answer);
      discardDraft();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <h2>第 {state.currentQuestion} 题追问</h2>
      <p>{state.currentFollowupText}</p>

      {/* 流式生成区 */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        style={{
          background: "#f5f5f5",
          padding: 12,
          margin: "12px 0",
          maxHeight: 200,
          overflowY: "auto",
        }}
      >
        {toolStatus !== "" && <p aria-live="polite">{toolStatus}</p>}
        {/* 两段式渲染：生成中纯文本，结束后 Markdown */}
        {isDone ? (
          <div dangerouslySetInnerHTML={{ __html: renderedContent as string }} />
        ) : (
          <p>{streamText}</p>
        )}
        {/* 断流重试：error 状态时在文本区域内显示重试按钮 */}
        {isError && (
          <button type="button" onClick={retry}>
            🔄 重新连接
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit}>
        <textarea
          aria-label={`第 ${state.currentQuestion} 题追答`}
          value={answer}
          onChange={(event) => {
            updateDraft(event.target.value);
            setError(null);
          }}
        />
        <p>输入内容是本机未提交草稿，提交后才会计入已确认回答。</p>
        {storageFailed && (
          <p role="alert">浏览器草稿存储不可用，当前输入仅保留在本页面。</p>
        )}
        {error !== null && <p role="alert">{error}</p>}
        <button type="submit" disabled={submitting}>
          {submitting ? "提交中…" : "提交追答"}
        </button>
      </form>
    </div>
  );
}
