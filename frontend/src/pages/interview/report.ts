import { interviewQuestions, type InterviewState } from "./interviewConfig.ts";

export interface FollowupView {
  question: string;
  ans: string;
  state: "pending" | "answered";
}

export interface QuestionView {
  questionId: number;
  question: string;
  answer: string;
  followupList: FollowupView[];
  answerState: "未作答" | "已作答" | "待追问";
}

export interface InterviewReport {
  interviewId: string;
  totalQuestions: number;
  currentState: string;
  questions: QuestionView[];
}

function buildUnanswered(questionIndex: number): QuestionView {
  const snapshot = interviewQuestions[questionIndex - 1];
  return {
    questionId: questionIndex,
    question: snapshot.text,
    answer: "",
    followupList: [],
    answerState: "未作答",
  };
}

export function generateReport(state: InterviewState): InterviewReport {
  const questions: QuestionView[] = [];

  for (let index = 1; index <= state.totalQuestions; index += 1) {
    const snapshot = interviewQuestions[index - 1];
    const mainAnswer = state.responses[`${snapshot.id}:main`];
    const followupAnswer = state.responses[`${snapshot.id}:followup`];

    if (mainAnswer === undefined) {
      questions.push(buildUnanswered(index));
      continue;
    }

    // 与 reducer 同一规则：主答 < 10 字才需要追问。
    const needsFollowup = mainAnswer.trim().length < 10;
    let followupList: FollowupView[] = [];
    if (needsFollowup) {
      followupList =
        followupAnswer === undefined
          ? [{ question: snapshot.followup, ans: "", state: "pending" }]
          : [{ question: snapshot.followup, ans: followupAnswer, state: "answered" }];
    }

    const hasPending = followupList.some((item) => item.state === "pending");
    questions.push({
      questionId: index,
      question: snapshot.text,
      answer: mainAnswer,
      followupList,
      answerState: hasPending ? "待追问" : "已作答",
    });
  }

  return {
    interviewId: state.interviewId,
    totalQuestions: state.totalQuestions,
    currentState: state.currentState,
    questions,
  };
}
