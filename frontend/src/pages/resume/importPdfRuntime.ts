// PDF 导入的浏览器运行时层：依赖 pdfjs 与 Vite 的 worker 打包。
// 与纯逻辑层 importPdf.ts 分离，使纯逻辑可在 node 测试中独立验证。
//
// 硬约束：不接网络。pdfjs 的 worker 走 Vite 的 ?url 本地打包，
// 不使用 CDN worker。

import * as pdfjsLib from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { normalizeExtractedText, type PdfImportResult } from "./importPdf";

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

/**
 * 从 PDF File 对象中提取纯文本。
 * 逐页拼接，页内按文本块出现顺序输出。
 *
 * 返回结构化结果而非直接抛错，方便 UI 统一展示。
 */
export async function extractPdfText(file: File): Promise<PdfImportResult> {
  let data: ArrayBuffer;
  try {
    data = await file.arrayBuffer();
  } catch {
    return { ok: false, reason: "文件读取失败，请重新选择文件" };
  }

  let doc: pdfjsLib.PDFDocumentProxy;
  try {
    doc = await pdfjsLib.getDocument({ data }).promise;
  } catch {
    return { ok: false, reason: "不是有效的 PDF 文件，或文件已损坏" };
  }

  try {
    const parts: string[] = [];
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      // items 中的 str 即每个文本块的文字；
      // 用换行连接，使不同块落到不同行，便于后续按行切分。
      const lines = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .map((line) => line.trim())
        .filter((line) => line !== "");
      parts.push(lines.join("\n"));
    }
    return normalizeExtractedText(parts.join("\n"));
  } catch {
    return { ok: false, reason: "PDF 解析失败，请换一个文件试试" };
  } finally {
    await doc.cleanup();
  }
}
