import assert from "node:assert/strict";
import test from "node:test";
import {
  MIN_TEXT_LENGTH,
  normalizeExtractedText,
} from "../src/pages/resume/importPdf.ts";

test("提取文本达到阈值时返回成功并保留原文", () => {
  const text = "张三\n求职意向：Agent 开发工程师\n项目经历：AI 模拟面试助手";
  const result = normalizeExtractedText(text);

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.text, text);
  }
});

test("提取文本带首尾空白时被 trim 后仍算成功", () => {
  const padded = `   ${"A".repeat(MIN_TEXT_LENGTH)}   `;
  const result = normalizeExtractedText(padded);

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.text, "A".repeat(MIN_TEXT_LENGTH));
  }
});

test("空文本视为未识别到文字（扫描件/图片型 PDF）", () => {
  const result = normalizeExtractedText("");

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.match(result.reason, /未识别到简历文字/);
  }
});

test("文本过短视为未识别到文字", () => {
  const result = normalizeExtractedText("短");

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.match(result.reason, /未识别到简历文字/);
  }
});

test("阈值边界：少于阈值报错，等于阈值成功", () => {
  const justUnder = normalizeExtractedText("B".repeat(MIN_TEXT_LENGTH - 1));
  const justAt = normalizeExtractedText("B".repeat(MIN_TEXT_LENGTH));

  assert.equal(justUnder.ok, false);
  assert.equal(justAt.ok, true);
});
