// PDF 导入的纯逻辑层：不依赖浏览器、不依赖 pdfjs，便于单元测试。
//
// 定位：PDF 只是一种"文本来源"，提取出的文本与粘贴框文本等价，
// 后续切分、画像、编辑、持久化全部复用现有链路。
//
// 范围：第一版只支持文本型 PDF（WPS/Word 导出）。
// 扫描件（图片型 PDF）提取结果为空，这里明确报错，不做 OCR。

// 提取结果过短（字符数低于该阈值）视为"未识别到文字"，
// 用于过滤扫描件/图片型 PDF 与损坏文件。
export const MIN_TEXT_LENGTH = 20;

export type PdfImportResult =
  | { ok: true; text: string }
  | { ok: false; reason: string };

/**
 * 把"提取出的原始文本块"归一化为最终结果。
 * 纯函数：负责阈值判断与结果构造，便于在无浏览器环境下测试。
 */
export function normalizeExtractedText(rawText: string): PdfImportResult {
  const text = rawText.trim();
  if (text.length < MIN_TEXT_LENGTH) {
    return { ok: false, reason: "未识别到简历文字（可能是扫描件），请粘贴文本" };
  }
  return { ok: true, text };
}
