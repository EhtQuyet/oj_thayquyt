import type {
  AttendanceStatus,
  ItemType,
  MeetingProvider,
  QuestionLevel,
  QuestionType,
  Reveal,
  Work,
} from "@thayquyt/contracts";

export const ITEM_TYPES: Record<ItemType, string> = {
  problem: "Bài code",
  scratch: "Dự án Scratch",
  quiz: "Trắc nghiệm",
  journey: "Hành trình",
  text: "Viết câu trả lời",
  url: "Nộp liên kết",
  file: "Nộp tệp",
};
export const LEVELS: Record<QuestionLevel, string> = {
  recall: "Nhận biết",
  understand: "Thông hiểu",
  apply: "Vận dụng",
};
export const QUESTION_TYPES: Record<QuestionType, string> = {
  single: "Chọn một đáp án",
  multiple: "Chọn nhiều đáp án",
  true_false: "Đúng hay sai",
  statements: "Đúng/sai bốn ý",
  short: "Trả lời ngắn",
  fill: "Điền ô trống",
  column: "Đặt tính rồi tính",
  match: "Nối cặp",
  order: "Xếp thứ tự",
  graph: "Vẽ trên mặt phẳng toạ độ",
  essay: "Tự luận",
};
export const MEETINGS: Record<MeetingProvider, string> = {
  meet: "Google Meet",
  zoom: "Zoom",
  other: "phòng học",
};
/** Nói với học sinh khi điểm chưa được công bố. */
export const REVEAL_NOTES: Record<Reveal, string> = {
  submit: "Điểm và đáp án hiện ngay khi nộp.",
  closed: "Điểm và đáp án hiện sau giờ đóng.",
  never: "Điểm và đáp án do thầy cô báo riêng.",
};

export const num = (value: number) => value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });

type Lamp = "xanh" | "vang" | "do" | undefined;
/** Đèn và chữ cho phần việc của một mục hoặc cả bài giao. */
export function workLabel({ state, score }: Pick<Work, "state" | "score">, points: number) {
  const earned = score === null ? null : `${num(score)} trên ${points} điểm`;
  const labels: Record<Work["state"], { den: Lamp; text: string }> = {
    none: { den: undefined, text: earned ?? "Chưa nộp" },
    doing: { den: "vang", text: "Đang làm dở" },
    judging: { den: "vang", text: "Máy đang chấm" },
    waiting: { den: "vang", text: "Chờ thầy cô chấm" },
    done: { den: score === 0 ? "do" : "xanh", text: earned ?? "Đã nộp" },
  };
  return labels[state];
}

export const ATTENDANCE: Record<AttendanceStatus, string> = {
  present: "Có mặt",
  late: "Đi trễ",
  excused: "Có phép",
  absent: "Vắng",
};
