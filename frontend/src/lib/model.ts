interface DeltaEvent {
  type: "delta";
  id: string;
  session_id: string;
}

interface ToolEvent {
  type: "tool";
  id: string;
  session_id: string;
}

interface DoneEvent {
  type: "done";
  id: string;
  session_id: string;
}

interface ErrorEvent {
  type: "error";
  id: string;
  session_id: string;
}

export interface StreamEvent {
  type: DeltaEvent | ToolEvent | DoneEvent | ErrorEvent;
}
