import assert from "node:assert/strict";
import test from "node:test";
import {
  initialState,
  interviewReducer,
  type InterviewState,
} from "../src/pages/interview/interviewConfig.ts";
import { generateReport } from "../src/pages/interview/report.ts";

const clearAnswer = "我会结合数据是否有序以及是否需要按键查找来说明具体使用场景。";

function startedState(): InterviewState {
  return interviewReducer(initialState, { type: "startInterview" });
}

test("完整面试报告：每题原问、主答、追答都出现", () => {
  let state = startedState();
  state = interviewReducer(state, { type: "submitMainAnswer", answer: "用过" });
  state = interviewReducer(state, {
    type: "submitFollowupAnswer",
    answer: "列表适合按顺序保存数据，字典适合通过键快速查找。",
  });
  state = interviewReducer(state, { type: "submitMainAnswer", answer: clearAnswer });
  state = interviewReducer(state, { type: "submitMainAnswer", answer: clearAnswer });

  const report = generateReport(state);

  assert.equal(report.questions.length, 3);
  assert.equal(report.questions[0].answer, "用过");
  assert.equal(report.questions[0].answerState, "已作答");
  assert.equal(report.questions[0].followupList[0].state, "answered");
  assert.equal(report.questions[1].answerState, "已作答");
  assert.equal(report.questions[2].answerState, "已作答");
});

test("提前结束：剩余题显示未作答，不编造回答", () => {
  let state = startedState();
  state = interviewReducer(state, { type: "submitMainAnswer", answer: clearAnswer });
  state = interviewReducer(state, { type: "endInterview" });

  const report = generateReport(state);

  assert.equal(report.questions[0].answerState, "已作答");
  assert.equal(report.questions[1].answerState, "未作答");
  assert.equal(report.questions[1].answer, "");
  assert.deepEqual(report.questions[1].followupList, []);
  assert.equal(report.questions[2].answerState, "未作答");
});

test("含糊主答未追答：追问显示 pending，状态为待追问", () => {
  let state = startedState();
  state = interviewReducer(state, { type: "submitMainAnswer", answer: "用过" });

  const report = generateReport(state);

  assert.equal(report.questions[0].answerState, "待追问");
  assert.equal(report.questions[0].followupList[0].state, "pending");
  assert.equal(report.questions[0].followupList[0].ans, "");
});

test("相同状态重复生成报告结果一致", () => {
  let state = startedState();
  state = interviewReducer(state, { type: "submitMainAnswer", answer: clearAnswer });

  assert.deepEqual(generateReport(state), generateReport(state));
});

test("生成报告不修改原状态", () => {
  let state = startedState();
  state = interviewReducer(state, { type: "submitMainAnswer", answer: "用过" });
  const snapshot = structuredClone(state);

  generateReport(state);

  assert.deepEqual(state, snapshot);
});
