import { useState, type FormEvent } from "react";
import {
  interviewQuestions,
  type InterviewAction,
  type InterviewState,
} from "./interviewConfig";
import { useInterviewDraft } from "./useInterviewDraft";

type Props = {
  state: InterviewState;
  dispatch: (action: InterviewAction) => void;
};

export default function InterviewQuestion({ state, dispatch }: Props) {
  const [error, setError] = useState<string | null>(null);
  const question = interviewQuestions[state.currentQuestion - 1];
  const { draft: answer, updateDraft, discardDraft, storageFailed } = useInterviewDraft({
    interviewId: state.interviewId,
    questionId: question?.id ?? `q${state.currentQuestion}`,
    kind: "main",
  });

  if (question === undefined) {
    return null;
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (answer.trim() === "") {
      setError("回答不能为空");
      return;
    }

    dispatch({ type: "submitMainAnswer", answer });
    discardDraft();
  };

  return (
    <div>
      <h2>
        第 {state.currentQuestion}/{state.totalQuestions} 题
      </h2>
      <p>{question.text}</p>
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
        <button type="submit">提交主答</button>
      </form>
      <button onClick={() => dispatch({ type: "endInterview" })}>结束面试</button>
    </div>
  );
}
