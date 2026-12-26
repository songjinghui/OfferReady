import { useState } from "react";
import {
  clearInterviewDraft,
  loadInterviewDraft,
  saveInterviewDraft,
  type InterviewDraftLocator,
} from "./drafts";

export function useInterviewDraft(locator: InterviewDraftLocator) {
  const [draft, setDraft] = useState(() => loadInterviewDraft(locator));
  const [storageFailed, setStorageFailed] = useState(false);

  const updateDraft = (value: string) => {
    setDraft(value);
    setStorageFailed(!saveInterviewDraft(locator, value));
  };

  const discardDraft = () => {
    setDraft("");
    setStorageFailed(!clearInterviewDraft(locator));
  };

  return { draft, updateDraft, discardDraft, storageFailed };
}
