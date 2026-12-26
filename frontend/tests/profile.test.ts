import assert from "node:assert/strict";
import test from "node:test";
import {
  cloneProfile,
  sampleProfile,
  saveProfile,
  splitResumeText,
  undoProfileSave,
  validateProfile,
  type ProfileHistory,
  type ResumeProfile,
} from "../src/pages/resume/profile.ts";

test("保存修改后的行时旧画像保持不变", () => {
  const original = cloneProfile(sampleProfile);
  const originalSnapshot = cloneProfile(original);
  const next: ResumeProfile = {
    lines: [...original.lines.slice(0, 1), "新的一行画像"],
  };
  const initialHistory: ProfileHistory = { current: original, previous: null };

  const saved = saveProfile(initialHistory, next);

  assert.equal(saved.current.lines[1], "新的一行画像");
  assert.deepEqual(original, originalSnapshot);
  assert.equal(saved.previous, original);
});

test("撤销上次保存恢复上一版画像", () => {
  const original = cloneProfile(sampleProfile);
  const next = cloneProfile(original);
  next.lines[0] = "修改后的第一行";
  const saved = saveProfile({ current: original, previous: null }, next);

  const restored = undoProfileSave(saved);

  assert.equal(restored.current, original);
  assert.equal(restored.current.lines[0], original.lines[0]);
  assert.equal(restored.previous, null);
});

test("空白行不能通过校验", () => {
  const blank = cloneProfile(sampleProfile);
  blank.lines[0] = "   ";

  assert.equal(validateProfile(blank), "每一行都不能为空");
  assert.equal(validateProfile(sampleProfile), null);
});

test("按行切分简历文本，空行被过滤", () => {
  const lines = splitResumeText("第一行\n\n第二行  \n\r\n第三行");

  assert.deepEqual(lines, ["第一行", "第二行", "第三行"]);
});
