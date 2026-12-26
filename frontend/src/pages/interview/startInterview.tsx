import type { InterviewAction } from "./interviewConfig";

type Props = {
  dispatch: (action: InterviewAction) => void;
};

export default function StartInterview({ dispatch }: Props) {
  return (
    <div>
      <p>本场面试包含三道固定题，回答含糊时会先进行一次追问。</p>
      <button onClick={() => dispatch({ type: "startInterview" })}>开始面试</button>
    </div>
  );
}
