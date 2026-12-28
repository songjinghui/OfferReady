import { useEffect, useState } from "react";
import { api, type InterviewReportDTO, type InterviewStateDTO } from "../../api";

type Props = {
  state: InterviewStateDTO;
};

/**
 * 结束页：报告由后端 generate_report 纯函数生成，前端只负责渲染。
 * 不再本地重算，避免与后端规则产生分歧。
 */
export default function EndInterview({ state }: Props) {
  const [report, setReport] = useState<InterviewReportDTO | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getReport(state.interviewId)
      .then((next) => {
        if (!cancelled) {
          setReport(next);
          setError(null);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setError(err.message);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [state.interviewId]);

  if (error !== null) {
    return <p role="alert">报告加载失败：{error}</p>;
  }
  if (report === null) {
    return <p>正在生成报告…</p>;
  }

  return (
    <div>
      <h2>面试已结束</h2>
      <p>会话 ID：{report.interviewId}；共 {report.totalQuestions} 题。</p>

      {report.questions.map((question) => (
        <section key={question.question_id}>
          <h3>
            第 {question.question_id} 题 · {question.answer_state}
          </h3>
          <p>原问：{question.question}</p>
          <p>主答：{question.answer || "（未提交）"}</p>
          {question.followup_list.map((followup, index) => (
            <div key={index}>
              <p>追问：{followup.question}</p>
              <p>
                追答：{followup.ans || "（未提交）"} · {followup.state}
              </p>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
