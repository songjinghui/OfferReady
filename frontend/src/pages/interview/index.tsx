import { useReducer } from "react";
import { initialState, interviewStateMap, interviewReducer } from "./interviewConfig";
import EndInterview from "./endInterview";
import InterviewQuestion from "./interviewQuestion";
import FollowupQuestion from "./followupQuestion";
import StartInterview from "./startInterview";

export default function InterviewPage() {
  const [state, dispatch] = useReducer(interviewReducer, initialState);
  const isAnswering =
    state.currentState === interviewStateMap.interviewQuestion ||
    state.currentState === interviewStateMap.followupQuestion;

  return (
    <div>
      {isAnswering && (
        <p>已确认回答：{Object.keys(state.responses).length} 条；输入框内容仍是未提交草稿。</p>
      )}
      {state.currentState === interviewStateMap.startInterview && (
        <StartInterview dispatch={dispatch} />
      )}
      {state.currentState === interviewStateMap.interviewQuestion && (
        <InterviewQuestion
          key={`${state.interviewId}:${state.currentQuestion}:main`}
          state={state}
          dispatch={dispatch}
        />
      )}
      {state.currentState === interviewStateMap.followupQuestion && (
        <FollowupQuestion
          key={`${state.interviewId}:${state.currentQuestion}:followup`}
          state={state}
          dispatch={dispatch}
        />
      )}
      {state.currentState === interviewStateMap.endInterview && <EndInterview state={state} />}
    </div>
  );
}
