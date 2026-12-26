import assert from "node:assert/strict";
import test from "node:test";
import {
  clearInterviewDraft,
  loadInterviewDraft,
  saveInterviewDraft,
  type DraftStorage,
  type InterviewDraftLocator,
} from "../src/pages/interview/drafts.ts";

function memoryStorage() {
  const entries = new Map<string, string>();
  const storage: DraftStorage = {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value);
    },
    removeItem: (key) => {
      entries.delete(key);
    },
  };
  return { entries, storage };
}

const mainDraft: InterviewDraftLocator = {
  interviewId: "session-1",
  questionId: "q1",
  kind: "main",
};

test("同一会话可以保存并恢复包含中文和换行的草稿", () => {
  const { storage } = memoryStorage();
  const value = "第一行：我负责接口联调。\n第二行：还没有写完。";

  assert.equal(saveInterviewDraft(mainDraft, value, storage), true);
  assert.equal(loadInterviewDraft(mainDraft, storage), value);
});

test("不同会话的同一道题互不串稿，清理一个会话不影响另一个", () => {
  const { storage } = memoryStorage();
  const otherSession = { ...mainDraft, interviewId: "session-2" };
  saveInterviewDraft(mainDraft, "会话一的草稿", storage);
  saveInterviewDraft(otherSession, "会话二的草稿", storage);

  assert.equal(loadInterviewDraft(mainDraft, storage), "会话一的草稿");
  assert.equal(loadInterviewDraft(otherSession, storage), "会话二的草稿");

  clearInterviewDraft(mainDraft, storage);
  assert.equal(loadInterviewDraft(mainDraft, storage), "");
  assert.equal(loadInterviewDraft(otherSession, storage), "会话二的草稿");
});

test("题号以及主答和追答分别隔离，提交只清除当前草稿", () => {
  const { storage } = memoryStorage();
  const followupDraft = { ...mainDraft, kind: "followup" as const };
  const secondQuestion = { ...mainDraft, questionId: "q2" };
  saveInterviewDraft(mainDraft, "第一题主答", storage);
  saveInterviewDraft(followupDraft, "第一题追答", storage);
  saveInterviewDraft(secondQuestion, "第二题主答", storage);

  clearInterviewDraft(mainDraft, storage);

  assert.equal(loadInterviewDraft(mainDraft, storage), "");
  assert.equal(loadInterviewDraft(followupDraft, storage), "第一题追答");
  assert.equal(loadInterviewDraft(secondQuestion, storage), "第二题主答");
});

test("清空输入会移除对应存储项", () => {
  const { entries, storage } = memoryStorage();
  saveInterviewDraft(mainDraft, "待删除", storage);

  saveInterviewDraft(mainDraft, "", storage);

  assert.equal(loadInterviewDraft(mainDraft, storage), "");
  assert.equal(entries.size, 0);
});

test("浏览器存储不可用时降级为内存输入且不抛异常", () => {
  const storage: DraftStorage = {
    getItem: () => {
      throw new Error("storage denied");
    },
    setItem: () => {
      throw new Error("storage denied");
    },
    removeItem: () => {
      throw new Error("storage denied");
    },
  };

  assert.equal(loadInterviewDraft(mainDraft, storage), "");
  assert.equal(saveInterviewDraft(mainDraft, "仍能输入", storage), false);
  assert.equal(clearInterviewDraft(mainDraft, storage), false);
});
