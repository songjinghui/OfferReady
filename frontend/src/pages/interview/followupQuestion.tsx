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

export default function FollowupQuestion({ state, dispatch }: Props) {
  const [error, setError] = useState<string | null>(null);
  const question = interviewQuestions[state.currentQuestion - 1];
  const { draft: answer, updateDraft, discardDraft, storageFailed } = useInterviewDraft({
    interviewId: state.interviewId,
    questionId: question?.id ?? `q${state.currentQuestion}`,
    kind: "followup",
  });

  if (question === undefined) {
    return null;
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (answer.trim() === "") {
      setError("追答不能为空");
      return;
    }

    dispatch({ type: "submitFollowupAnswer", answer });
    discardDraft();
  };

  return (
    <div>
      <h2>第 {state.currentQuestion} 题追问</h2>
      <p>{question.followup}</p>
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
        <button type="submit">提交追答</button>
      </form>
    </div>
  );
}
