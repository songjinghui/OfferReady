/**
 * 后端 API 封装。
 *
 * 状态唯一真相源在后端：前端不存面试状态，每次提交后用返回的新 state 渲染。
 * localStorage 仅保留「未提交的输入草稿」，与这里的已确认状态完全分离。
 */

const BASE_URL = "http://localhost:8000/api";

export type InterviewPhase =
  | "startInterview"
  | "interviewQuestion"
  | "followupQuestion"
  | "endInterview";

export interface FollowupItem {
  question: string;
  ans: string;
  state: "pending" | "answered";
}

export interface ResponseItem {
  question_id: number;
  question: string;
  answer: string;
  followup_list: FollowupItem[];
  answer_state: string;
}

/** 与后端 InterviewStateResponse 对齐（camelCase）。 */
export interface InterviewStateDTO {
  interviewId: string;
  currentState: InterviewPhase;
  currentQuestion: number;
  totalQuestions: number;
  currentFollowupQuestion: number;
  /** 当前题主问文本（后端按 current_question 从固定快照取出）。 */
  currentQuestionText: string;
  /** 当前题追问文本。 */
  currentFollowupText: string;
  responses: ResponseItem[];
}

export interface ReportQuestion {
  question_id: number;
  question: string;
  answer: string;
  followup_list: FollowupItem[];
  answer_state: string;
}

export interface InterviewReportDTO {
  interviewId: string;
  totalQuestions: number;
  currentQuestion: number;
  currentState: string;
  questions: ReportQuestion[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...init,
    });
  } catch {
    throw new Error("无法连接后端服务，请确认后端已启动（端口 8000）");
  }

  if (!response.ok) {
    let detail = `请求失败（${response.status}）`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (typeof body.detail === "string") {
        detail = body.detail;
      }
    } catch {
      // 非 JSON 错误体，保留默认文案。
    }
    throw new Error(detail);
  }

  return (await response.json()) as T;
}

export const api = {
  health: () => request<{ status: string }>("/health"),

  startInterview: () =>
    request<InterviewStateDTO>("/interview/start", { method: "POST" }),

  getInterview: (interviewId: string) =>
    request<InterviewStateDTO>(`/interview/${interviewId}`),

  submitMainAnswer: (interviewId: string, answer: string) =>
    request<InterviewStateDTO>(`/interview/${interviewId}/main`, {
      method: "POST",
      body: JSON.stringify({ answer }),
    }),

  submitFollowupAnswer: (interviewId: string, answer: string) =>
    request<InterviewStateDTO>(`/interview/${interviewId}/followup`, {
      method: "POST",
      body: JSON.stringify({ answer }),
    }),

  getReport: (interviewId: string) =>
    request<InterviewReportDTO>(`/interview/${interviewId}/report`),

  getResume: () => request<{ lines: string[] }>("/resume"),

  saveResume: (lines: string[]) =>
    request<{ lines: string[] }>("/resume", {
      method: "POST",
      body: JSON.stringify({ lines }),
    }),
};
