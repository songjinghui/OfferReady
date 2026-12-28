import { useEffect, useState } from "react";
import { api, type InterviewStateDTO } from "../../api";
import EndInterview from "./endInterview";
import InterviewQuestion from "./interviewQuestion";
import FollowupQuestion from "./followupQuestion";
import StartInterview from "./startInterview";

/**
 * 面试页：状态唯一真相源在后端。
 * - 提交即 await 接口，用后端返回的新 state 渲染。
 * - localStorage 仅保留「未提交的输入草稿」（见 useInterviewDraft），与已确认状态分离。
 * - 刷新页面时如果 URL 里带 interviewId，则从后端恢复进度。
 */

interface Props {
  /** 从 URL 或 localStorage 恢复的面试 ID；为 null 表示尚未开始。 */
  initialInterviewId?: string | null;
}

export default function InterviewPage({ initialInterviewId = null }: Props) {
  const [state, setState] = useState<InterviewStateDTO | null>(null);
  const [loading, setLoading] = useState(initialInterviewId !== null);
  const [pageError, setPageError] = useState<string | null>(null);

  // 首次进入：若带了 interviewId，从后端恢复。
  useEffect(() => {
    if (initialInterviewId === null) {
      return;
    }
    let cancelled = false;
    api
      .getInterview(initialInterviewId)
      .then((next) => {
        if (!cancelled) {
          setState(next);
          setPageError(null);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setPageError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [initialInterviewId]);

  const handleStart = async () => {
    setPageError(null);
    try {
      const next = await api.startInterview();
      setState(next);
    } catch (err) {
      setPageError((err as Error).message);
    }
  };

  const handleSubmitMain = async (answer: string) => {
    if (state === null) {
      return;
    }
    setPageError(null);
    try {
      const next = await api.submitMainAnswer(state.interviewId, answer);
      setState(next);
    } catch (err) {
      setPageError((err as Error).message);
    }
  };

  const handleSubmitFollowup = async (answer: string) => {
    if (state === null) {
      return;
    }
    setPageError(null);
    try {
      const next = await api.submitFollowupAnswer(state.interviewId, answer);
      setState(next);
    } catch (err) {
      setPageError((err as Error).message);
    }
  };

  if (loading) {
    return <p>正在恢复面试进度…</p>;
  }

  if (state === null) {
    return (
      <div>
        {pageError !== null && <p role="alert">{pageError}</p>}
        <StartInterview onStart={handleStart} />
      </div>
    );
  }

  const isAnswering =
    state.currentState === "interviewQuestion" ||
    state.currentState === "followupQuestion";

  return (
    <div>
      {pageError !== null && <p role="alert">{pageError}</p>}
      {isAnswering && (
        <p>已确认回答：{state.responses.length} 条；输入框内容仍是未提交草稿。</p>
      )}
      {state.currentState === "interviewQuestion" && (
        <InterviewQuestion
          key={`${state.interviewId}:${state.currentQuestion}:main`}
          state={state}
          onSubmit={handleSubmitMain}
        />
      )}
      {state.currentState === "followupQuestion" && (
        <FollowupQuestion
          key={`${state.interviewId}:${state.currentQuestion}:followup`}
          state={state}
          onSubmit={handleSubmitFollowup}
        />
      )}
      {state.currentState === "endInterview" && <EndInterview state={state} />}
    </div>
  );
}
