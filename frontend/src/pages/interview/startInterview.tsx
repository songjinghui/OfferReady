type Props = {
  onStart: () => void;
};

export default function StartInterview({ onStart }: Props) {
  return (
    <div>
      <p>本场面试包含三道固定题，回答含糊时会先进行一次追问。</p>
      <button onClick={onStart}>开始面试</button>
    </div>
  );
}
