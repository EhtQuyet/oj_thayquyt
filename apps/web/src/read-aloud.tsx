import { MenuIcon } from "@thayquyt/ui";
import { useEffect, useState, useSyncExternalStore } from "react";
import { spoken } from "./lib/spoken.ts";

type Voice = SpeechSynthesisVoice | "none" | "unknown";
const synth = () => globalThis.speechSynthesis as SpeechSynthesis | undefined;

/** Trình duyệt nạp danh sách giọng sau khi trang đã mở, nên lúc đầu là "unknown". */
function voiceNow(): Voice {
  const voices = synth()?.getVoices() ?? [];
  if (voices.length === 0) return "unknown";
  return voices.find((v) => /^vi([-_]|$)/i.test(v.lang)) ?? "none";
}
function onVoices(change: () => void) {
  synth()?.addEventListener("voiceschanged", change);
  return () => synth()?.removeEventListener("voiceschanged", change);
}
const useVoice = () => useSyncExternalStore(onVoices, voiceNow);

/** Nút đọc đề cho em nhỏ chưa đọc nhanh. Dùng giọng có sẵn của máy, không gửi chữ đi đâu. */
export function ReadAloud({ text }: { text: string }) {
  const voice = useVoice();
  const [reading, setReading] = useState(false);
  useEffect(() => () => synth()?.cancel(), []);
  if (typeof voice === "string") return null;
  const { lang } = voice;
  function press() {
    speechSynthesis.cancel();
    if (reading) return setReading(false);
    const say = new SpeechSynthesisUtterance(spoken(text));
    say.voice = voice as SpeechSynthesisVoice;
    say.lang = lang;
    say.rate = 0.9;
    say.onend = () => setReading(false);
    say.onerror = () => setReading(false);
    setReading(true);
    speechSynthesis.speak(say);
  }
  return (
    <button
      type="button"
      className="tq-chip gap-2"
      title={reading ? "Dừng đọc" : "Nghe đọc đề"}
      onClick={press}
    >
      <MenuIcon name={reading ? "close" : "speaker"} />
      <span className="max-sm:sr-only">{reading ? "Dừng đọc" : "Nghe đọc đề"}</span>
    </button>
  );
}

/** Máy không có giọng Việt thì nói một lần ở đầu bài, thay vì đặt nút không chạy ở từng câu. */
export function NoVoiceNote() {
  if (useVoice() !== "none") return null;
  return (
    <p className="flex items-center gap-2.5 text-sm text-muc-nhat">
      <MenuIcon name="speaker" />
      Muốn nghe đọc đề, mở bài này bằng trình duyệt Edge hoặc bằng điện thoại.
    </p>
  );
}
