import type { ResumeProfile } from "./profile";

type Props = {
  profile: ResumeProfile;
  canUndo: boolean;
  onEdit: () => void;
  onUndo: () => void;
};

export default function DisplayResume({ profile, canUndo, onEdit, onUndo }: Props) {
  return (
    <div>
      <h2>简历画像</h2>
      <ul>
        {profile.lines.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ul>
      <button onClick={onEdit}>编辑</button>{" "}
      <button onClick={onUndo} disabled={!canUndo}>
        撤销上次保存
      </button>
    </div>
  );
}
