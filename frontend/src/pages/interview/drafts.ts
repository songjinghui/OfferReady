export type InterviewDraftKind = "main" | "followup";

export interface InterviewDraftLocator {
  interviewId: string;
  questionId: string;
  kind: InterviewDraftKind;
}

export type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const DRAFT_KEY_PREFIX = "offerready:interview-draft:";

export function interviewDraftKey({
  interviewId,
  questionId,
  kind,
}: InterviewDraftLocator): string {
  return `${DRAFT_KEY_PREFIX}${encodeURIComponent(interviewId)}:${encodeURIComponent(questionId)}:${kind}`;
}

function browserStorage(): DraftStorage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadInterviewDraft(
  locator: InterviewDraftLocator,
  storage?: DraftStorage,
): string {
  const target = storage ?? browserStorage();
  if (target === null) {
    return "";
  }

  try {
    return target.getItem(interviewDraftKey(locator)) ?? "";
  } catch {
    return "";
  }
}

export function saveInterviewDraft(
  locator: InterviewDraftLocator,
  value: string,
  storage?: DraftStorage,
): boolean {
  const target = storage ?? browserStorage();
  if (target === null) {
    return false;
  }

  try {
    const key = interviewDraftKey(locator);
    if (value === "") {
      target.removeItem(key);
    } else {
      target.setItem(key, value);
    }
    return true;
  } catch {
    return false;
  }
}

export function clearInterviewDraft(
  locator: InterviewDraftLocator,
  storage?: DraftStorage,
): boolean {
  const target = storage ?? browserStorage();
  if (target === null) {
    return false;
  }

  try {
    target.removeItem(interviewDraftKey(locator));
    return true;
  } catch {
    return false;
  }
}
