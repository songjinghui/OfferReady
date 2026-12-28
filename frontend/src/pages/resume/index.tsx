import { useEffect, useRef, useState } from "react";
import { api } from "../../api";
import EditResume from "./edit";
import DisplayResume from "./displayResume";
import { extractPdfText } from "./importPdfRuntime";
import {
  sampleProfile,
  saveProfile,
  splitResumeText,
  undoProfileSave,
  type ProfileHistory,
  type ResumeProfile,
} from "./profile";

const STORAGE_KEY = "offerready:resume-profile";

function loadProfile(): ResumeProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      return sampleProfile;
    }
    const parsed = JSON.parse(raw) as ResumeProfile;
    if (!Array.isArray(parsed.lines)) {
      return sampleProfile;
    }
    return parsed;
  } catch {
    return sampleProfile;
  }
}

export default function ResumePage() {
  const [history, setHistory] = useState<ProfileHistory>(() => ({
    current: loadProfile(),
    previous: null,
  }));
  const [rawInput, setRawInput] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [isImportingPdf, setIsImportingPdf] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 双写：localStorage（即时可用）+ 后端 JSON 文件（唯一真相源，后续接数据库时替换）。
  // 后端写失败不阻塞 UI，只在控制台留痕。
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history.current));
    void api.saveResume(history.current.lines).catch((err: Error) => {
      // 后端未启动或写失败时，本地画像仍可用，不向用户暴露。
      console.warn("简历后端同步失败：", err.message);
    });
  }, [history]);

  const handleImport = () => {
    const lines = splitResumeText(rawInput);
    if (lines.length === 0) {
      return;
    }
    const next: ResumeProfile = { lines };
    setHistory((current) => saveProfile(current, next));
    setRawInput("");
  };

  const handlePdfSelected = async (file: File) => {
    setPdfError(null);
    setIsImportingPdf(true);
    try {
      const result = await extractPdfText(file);
      if (!result.ok) {
        setPdfError(result.reason);
        return;
      }
      // PDF 提取出的文本与粘贴文本等价，直接走同一套切分链路。
      const lines = splitResumeText(result.text);
      if (lines.length === 0) {
        setPdfError("PDF 中未切分出任何内容");
        return;
      }
      const next: ResumeProfile = { lines };
      setHistory((current) => saveProfile(current, next));
    } finally {
      setIsImportingPdf(false);
      if (fileInputRef.current !== null) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleSave = (nextProfile: ResumeProfile) => {
    setHistory((currentHistory) => saveProfile(currentHistory, nextProfile));
    setIsEditing(false);
  };

  const handleUndo = () => {
    setHistory((currentHistory) => undoProfileSave(currentHistory));
  };

  return (
    <div>
      <section>
        <h2>粘贴简历</h2>
        <textarea
          aria-label="简历文本"
          rows={6}
          value={rawInput}
          onChange={(event) => setRawInput(event.target.value)}
          placeholder="把简历粘贴到这里，按行自动切分"
        />
        <button onClick={handleImport} disabled={rawInput.trim() === ""}>
          导入并切分
        </button>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            style={{ display: "none" }}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                void handlePdfSelected(file);
              }
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isImportingPdf}
          >
            {isImportingPdf ? "正在解析 PDF…" : "导入 PDF"}
          </button>
        </div>
        {pdfError !== null && <p role="alert">{pdfError}</p>}
      </section>

      {!isEditing && (
        <DisplayResume
          profile={history.current}
          canUndo={history.previous !== null}
          onEdit={() => setIsEditing(true)}
          onUndo={handleUndo}
        />
      )}
      {isEditing && (
        <EditResume
          profile={history.current}
          onSave={handleSave}
          onCancel={() => setIsEditing(false)}
        />
      )}
    </div>
  );
}
