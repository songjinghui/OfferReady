import assert from "node:assert/strict";
import test from "node:test";
import {
  initialState,
  interviewReducer,
  interviewStateMap,
  type InterviewState,
} from "../src/pages/interview/interviewConfig.ts";

const clearAnswer = "我会结合数据是否有序以及是否需要按键查找来说明具体使用场景。";

function startedState(): InterviewState {
  return interviewReducer(initialState, { type: "startInterview" });
}

test("开始面试进入第一题且不修改初始状态", () => {
  const snapshot = structuredClone(initialState);

  const state = startedState();

  assert.equal(state.currentState, interviewStateMap.interviewQuestion);
  assert.equal(state.currentQuestion, 1);
  assert.deepEqual(initialState, snapshot);
});

test("含糊主答进入追答且题号不变，旧状态保持不变", () => {
  const main = startedState();
  const snapshot = structuredClone(main);

  const followup = interviewReducer(main, { type: "submitMainAnswer", answer: "用过" });

  assert.equal(followup.currentState, interviewStateMap.followupQuestion);
  assert.equal(followup.currentQuestion, 1);
  assert.equal(followup.currentFollowupQuestion, 1);
  assert.equal(followup.responses["q1:main"], "用过");
  assert.deepEqual(main, snapshot);
});

test("提交追答后进入第二题并保留两条回答", () => {
  const main = startedState();
  const followup = interviewReducer(main, { type: "submitMainAnswer", answer: "用过" });
  const snapshot = structuredClone(followup);

  const next = interviewReducer(followup, {
    type: "submitFollowupAnswer",
    answer: "列表适合按顺序保存数据，字典适合通过键快速查找。",
  });

  assert.equal(next.currentState, interviewStateMap.interviewQuestion);
  assert.equal(next.currentQuestion, 2);
  assert.equal(next.currentFollowupQuestion, 0);
  assert.equal(next.responses["q1:main"], "用过");
  assert.equal(
    next.responses["q1:followup"],
    "列表适合按顺序保存数据，字典适合通过键快速查找。",
  );
  assert.deepEqual(followup, snapshot);
});

test("清晰主答不触发追问并直接推进题号", () => {
  const next = interviewReducer(startedState(), {
    type: "submitMainAnswer",
    answer: clearAnswer,
  });

  assert.equal(next.currentState, interviewStateMap.interviewQuestion);
  assert.equal(next.currentQuestion, 2);
  assert.equal(next.responses["q1:main"], clearAnswer);
});

test("第三题主答完成后结束且不出现第四题", () => {
  let state = startedState();
  for (let index = 0; index < 3; index += 1) {
    state = interviewReducer(state, { type: "submitMainAnswer", answer: clearAnswer });
  }

  assert.equal(state.currentState, interviewStateMap.endInterview);
  assert.equal(state.currentQuestion, 3);
  assert.equal(state.isEnd, true);
  assert.equal(Object.keys(state.responses).length, 3);
});

test("空白回答和结束后的重复操作不改变原状态", () => {
  const main = startedState();
  const blankResult = interviewReducer(main, { type: "submitMainAnswer", answer: "  \n" });
  const ended = interviewReducer(main, { type: "endInterview" });
  const repeatedEnd = interviewReducer(ended, { type: "endInterview" });
  const lateAnswer = interviewReducer(ended, {
    type: "submitMainAnswer",
    answer: clearAnswer,
  });

  assert.equal(blankResult, main);
  assert.equal(repeatedEnd, ended);
  assert.equal(lateAnswer, ended);
});
