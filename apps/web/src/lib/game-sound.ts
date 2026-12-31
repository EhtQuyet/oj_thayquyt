import { useSyncExternalStore } from "react";

/**
 * Tiếng của game, tạo bằng nốt nhạc ngay trên máy nên không phải tải tệp nào. Tiếng chỉ có sau khi
 * em bấm một thứ gì đó, và tắt được ở thanh trên; lựa chọn nhớ trên máy.
 */
type Shape = "sine" | "triangle";
/** Cao độ (Hz), lúc bắt đầu và độ dài (giây), độ lớn, dạng sóng, cao độ lúc kết thúc nếu trượt. */
type Note = [hz: number, at: number, long: number, loud: number, shape?: Shape, slideTo?: number];

const C5 = 523.25;
const E5 = 659.25;
const G5 = 783.99;
const C6 = 1046.5;
const E6 = 1318.5;
const G6 = 1568;

const NOTES = {
  tap: [[660, 0, 0.07, 0.16, "sine", 880]],
  right: [
    [E5, 0, 0.16, 0.3],
    [G5, 0.09, 0.16, 0.3],
    [C6, 0.18, 0.34, 0.34],
  ],
  // Trầm và mềm: báo thử lại, không phải còi phạt.
  wrong: [
    [330, 0, 0.18, 0.3, "sine", 294],
    [262, 0.16, 0.3, 0.3, "sine", 233],
  ],
  boss: [
    [131, 0, 0.5, 0.4],
    [156, 0.22, 0.5, 0.4],
    [196, 0.44, 0.9, 0.4],
    [392, 0.44, 0.9, 0.16],
  ],
  win: [
    [C5, 0, 0.18, 0.3],
    [E5, 0.13, 0.18, 0.3],
    [G5, 0.26, 0.18, 0.3],
    [C6, 0.39, 0.6, 0.34],
    [E5, 0.39, 0.6, 0.18],
  ],
  crystal: [
    [C5, 0, 0.2, 0.3],
    [G5, 0.14, 0.2, 0.3],
    [C6, 0.28, 0.2, 0.3],
    [E6, 0.42, 0.9, 0.26, "sine"],
    [G6, 0.54, 0.9, 0.2, "sine"],
    [C5, 0.42, 1, 0.2],
  ],
  star: [
    [E6, 0, 0.35, 0.22, "sine"],
    [G6, 0.05, 0.4, 0.16, "sine"],
  ],
} satisfies Record<string, Note[]>;
export type GameSound = keyof typeof NOTES;

/** Đặt các nốt của một tiếng vào `at` giây của `audio`. */
export function placeSound(audio: BaseAudioContext, name: GameSound, at: number) {
  const notes: Note[] = NOTES[name];
  for (const [hz, start, long, loud, shape = "triangle", slideTo] of notes) {
    const from = at + start;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.type = shape;
    tone.frequency.setValueAtTime(hz, from);
    if (slideTo) tone.frequency.exponentialRampToValueAtTime(slideTo, from + long);
    // Vào nhanh rồi tắt dần, không có tiếng lách cách ở hai đầu.
    volume.gain.setValueAtTime(0, from);
    volume.gain.linearRampToValueAtTime(loud, from + 0.012);
    volume.gain.exponentialRampToValueAtTime(0.0001, from + long);
    tone.connect(volume).connect(audio.destination);
    tone.start(from);
    tone.stop(from + long);
  }
}

const KEY = "tq-tieng-game";
const listeners = new Set<() => void>();
const read = () => {
  try {
    return localStorage.getItem(KEY) !== "tat";
  } catch {
    return true;
  }
};
let on = read();
export function setSound(next: boolean) {
  on = next;
  try {
    localStorage.setItem(KEY, next ? "bat" : "tat");
  } catch {
    // Máy không cho lưu thì nhớ tới lúc đóng trang.
  }
  for (const notify of listeners) notify();
}
const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => void listeners.delete(notify);
};
export const useSound = () => useSyncExternalStore(subscribe, () => on);

let audio: AudioContext | undefined;
const played = new Map<string, number>();
/** `after`: chờ thêm mấy giây, để nối sau một tiếng khác. */
export function playSound(name: GameSound, after = 0) {
  // Chưa bấm gì trên trang thì trình duyệt chặn tiếng rồi phát dồn về sau, nên bỏ luôn.
  if (!on || typeof AudioContext === "undefined" || !navigator.userActivation?.hasBeenActive)
    return;
  // Cùng một tiếng gọi hai lần liền nhau thì chỉ phát một.
  const key = `${name} ${after}`;
  const now = performance.now();
  if (now - (played.get(key) ?? -Infinity) < 80) return;
  played.set(key, now);
  audio ??= new AudioContext();
  if (audio.state === "suspended") void audio.resume();
  placeSound(audio, name, audio.currentTime + 0.01 + after);
}
