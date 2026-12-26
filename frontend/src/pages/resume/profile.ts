// 简历画像：按行切分，暂不区分技能/项目。

export type ResumeProfile = {
  lines: string[];
};

export type ProfileHistory = {
  current: ResumeProfile;
  previous: ResumeProfile | null;
};

export const sampleProfile: ResumeProfile = {
  lines: [
    "三年 Python 后端开发经验",
    "熟悉 React 与 TypeScript",
    "做过 AI 模拟面试助手，负责 CLI 问答流程和 JSON 存档",
  ],
};

export function cloneProfile(profile: ResumeProfile): ResumeProfile {
  return {
    lines: [...profile.lines],
  };
}

export function validateProfile(profile: ResumeProfile): string | null {
  if (profile.lines.some((line) => line.trim() === "")) {
    return "每一行都不能为空";
  }

  return null;
}

export function saveProfile(history: ProfileHistory, next: ResumeProfile): ProfileHistory {
  return { current: next, previous: history.current };
}

export function undoProfileSave(history: ProfileHistory): ProfileHistory {
  if (history.previous === null) {
    return history;
  }

  return { current: history.previous, previous: null };
}

// 按行切分输入文本：空行跳过。
export function splitResumeText(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}
