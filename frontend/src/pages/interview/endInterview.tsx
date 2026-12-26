import { useMemo } from "react";
import type { InterviewState } from "./interviewConfig";
import { generateReport } from "./report";

export default function EndInterview({ state }: { state: InterviewState }) {
  const report = useMemo(() => generateReport(state), [state]);

  return (
    <div>
      <h2>面试已结束</h2>
      <p>会话 ID：{report.interviewId}；共 {report.totalQuestions} 题。</p>

      {report.questions.map((question) => (
        <section key={question.questionId}>
          <h3>
            第 {question.questionId} 题 · {question.answerState}
          </h3>
          <p>原问：{question.question}</p>
          <p>主答：{question.answer || "（未提交）"}</p>
          {question.followupList.map((followup, index) => (
            <div key={index}>
              <p>追问：{followup.question}</p>
              <p>追答：{followup.ans || "（未提交）"} · {followup.state}</p>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
