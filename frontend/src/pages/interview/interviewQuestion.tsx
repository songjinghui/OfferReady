import { useState, type FormEvent, useEffect } from "react";
import type { InterviewStateDTO } from "../../api";
import { useInterviewDraft } from "./useInterviewDraft";
import { useInterviewStream } from "../../lib/useInterviewStream";
import { marked } from "marked";

type Props = {
  state: InterviewStateDTO;
  onSubmit: (answer: string) => Promise<void>;
};

/**
 * 主答页：草稿继续走 localStorage（未提交输入），提交则 await 后端。
 * 问题文本由后端 state.currentQuestionText 直接给出，前端不再持有固定题目快照。
 *
 * 页面下方接入流式生成区，自动触发 useInterviewStream，
 * 展示「工具状态行 + 逐字流式回答」，模拟 AI 面试官分析题目的过程。
 */
export default function InterviewQuestion({ state, onSubmit }: Props) {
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
    kind: "main",
  });

  // 流式生成区：自动触发
  const {
    text: streamText,
    toolStatus,
    isDone,
    isError,
    scrollRef,
    handleScroll,
    start,
    retry,
  } = useInterviewStream(`${state.interviewId}:q${state.currentQuestion}:main`);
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
      setError("回答不能为空");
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
      <h2>
        第 {state.currentQuestion}/{state.totalQuestions} 题
      </h2>
      <p>{state.currentQuestionText}</p>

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
          aria-label={`第 ${state.currentQuestion} 题主答`}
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
          {submitting ? "提交中…" : "提交主答"}
        </button>
      </form>
    </div>
  );
}
