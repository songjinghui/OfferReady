
export const interviewStateMap = {
  startInterview: "startInterview",
  interviewQuestion: "interviewQuestion",
  followupQuestion: "followupQuestion",
  endInterview: "endInterview",
} as const;

export type InterviewPhase = (typeof interviewStateMap)[keyof typeof interviewStateMap];

export interface InterviewConfig {
  questionCount: number;
  maxFollowups: number;
  focusArea: string[];
}

export interface InterviewState {
  interviewId: string;
  isEnd: boolean;
  currentState: InterviewPhase;
  currentFollowupQuestion: number;
  totalQuestions: number;
  currentQuestion: number;
  responses: Record<string, string>;
}

export const interviewQuestions = [
  {
    id: "q1",
    text: "Python 中列表和字典分别适合保存什么数据？",
    followup: "请结合一个具体使用场景，说明你会怎样选择列表或字典。",
  },
  {
    id: "q2",
    text: "为什么程序重启后，只保存当前题号还不够？",
    followup: "除了题号，还需要恢复哪些状态才能继续原来的面试？",
  },
  {
    id: "q3",
    text: "你会怎样测试一个空 JD 输入？",
    followup: "你会怎样确认空 JD 没有创建残缺会话或存档？",
  },
];

export type InterviewAction =
  | { type: "startInterview" }
  | { type: "submitMainAnswer"; answer: string }
  | { type: "submitFollowupAnswer"; answer: string }
  | { type: "endInterview" };

export const initialState: InterviewState = {
  interviewId: "123456",
  isEnd: false,
  currentState: interviewStateMap.startInterview,
  currentFollowupQuestion: 0,
  totalQuestions: interviewQuestions.length,
  currentQuestion: 1,
  responses: {},
};

function isVagueAnswer(answer: string): boolean {
  return answer.length < 10;
}

function advanceQuestion(
  state: InterviewState,
  responses: Record<string, string>,
): InterviewState {
  if (state.currentQuestion >= state.totalQuestions) {
    return {
      ...state,
      currentState: interviewStateMap.endInterview,
      currentFollowupQuestion: 0,
      isEnd: true,
      responses,
    };
  }

  return {
    ...state,
    currentState: interviewStateMap.interviewQuestion,
    currentFollowupQuestion: 0,
    currentQuestion: state.currentQuestion + 1,
    responses,
  };
}

export const interviewReducer = (
  state: InterviewState,
  action: InterviewAction,
): InterviewState => {
  switch (action.type) {
    case "startInterview":
      if (state.currentState !== interviewStateMap.startInterview) {
        return state;
      }

      return {
        ...state,
        currentState: interviewStateMap.interviewQuestion,
        currentFollowupQuestion: 0,
        currentQuestion: 1,
        isEnd: false,
        responses: {},
      };

    case "submitMainAnswer": {
      const answer = action.answer.trim();
      if (
        state.currentState !== interviewStateMap.interviewQuestion ||
        state.isEnd ||
        answer === ""
      ) {
        return state;
      }

      const question = interviewQuestions[state.currentQuestion - 1];
      if (question === undefined) {
        return state;
      }

      const responses = { ...state.responses, [`${question.id}:main`]: answer };
      if (isVagueAnswer(answer)) {
        return {
          ...state,
          currentState: interviewStateMap.followupQuestion,
          currentFollowupQuestion: 1,
          responses,
        };
      }

      return advanceQuestion(state, responses);
    }

    case "submitFollowupAnswer": {
      const answer = action.answer.trim();
      if (
        state.currentState !== interviewStateMap.followupQuestion ||
        state.isEnd ||
        answer === ""
      ) {
        return state;
      }

      const question = interviewQuestions[state.currentQuestion - 1];
      if (question === undefined) {
        return state;
      }

      const responses = {
        ...state.responses,
        [`${question.id}:followup`]: answer,
      };
      return advanceQuestion(state, responses);
    }

    case "endInterview":
      if (state.currentState === interviewStateMap.endInterview || state.isEnd) {
        return state;
      }

      return { ...state, currentState: interviewStateMap.endInterview, isEnd: true };

    default:
      return state;
  }
};
