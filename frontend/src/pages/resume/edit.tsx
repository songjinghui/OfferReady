import { useState } from "react";
import { cloneProfile, validateProfile, type ResumeProfile } from "./profile";

type Props = {
  profile: ResumeProfile;
  onSave: (profile: ResumeProfile) => void;
  onCancel: () => void;
};

export default function EditResume({ profile, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState(() => cloneProfile(profile));
  const [error, setError] = useState<string | null>(null);

  const handleSave = () => {
    const validationError = validateProfile(draft);
    if (validationError !== null) {
      setError(validationError);
      return;
    }

    onSave(draft);
  };

  return (
    <div>
      <h2>编辑简历画像</h2>
      {draft.lines.map((line, index) => (
        <div key={index}>
          <input
            aria-label={`第 ${index + 1} 行`}
            value={line}
            onChange={(event) => {
              const nextLine = event.target.value;
              setDraft((current) => ({
                ...current,
                lines: current.lines.map((item, i) => (i === index ? nextLine : item)),
              }));
            }}
          />
        </div>
      ))}
      {error !== null && <p role="alert">{error}</p>}
      <button onClick={handleSave}>保存</button>
      <button onClick={onCancel}>取消编辑</button>
    </div>
  );
}
