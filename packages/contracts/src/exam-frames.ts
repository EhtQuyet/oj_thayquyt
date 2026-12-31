import type { QuestionLevel, QuestionType } from "./quizzes.ts";

export interface FramePart {
  title: string;
  type: QuestionType;
  /** Số câu theo mức độ. */
  levels: Partial<Record<QuestionLevel, number>>;
  /** Điểm của mỗi câu. */
  points: number;
}
export interface ExamFrame {
  id: string;
  name: string;
  /** Các lớp hay dùng khuôn này. */
  grades: [from: number, to: number];
  minutes: number;
  /** Dựa theo văn bản nào, và chỗ nào thầy cô cần tự đối chiếu. */
  note: string;
  parts: FramePart[];
}

/** Khuôn đề thang 10 cho môn Toán. Số câu mỗi mức độ là gợi ý, thầy cô sửa được sau khi bốc. */
export const EXAM_FRAMES: ExamFrame[] = [
  {
    id: "tot-nghiep",
    name: "Thi tốt nghiệp THPT",
    grades: [10, 12],
    minutes: 90,
    note: "Theo Quyết định 764/QĐ-BGDĐT: 12 câu chọn đáp án, 4 câu đúng/sai, 6 câu trả lời ngắn.",
    parts: [
      {
        title: "Chọn một đáp án",
        type: "single",
        levels: { recall: 9, understand: 3 },
        points: 0.25,
      },
      { title: "Đúng/sai bốn ý", type: "statements", levels: { understand: 4 }, points: 1 },
      {
        title: "Trả lời ngắn",
        type: "short",
        levels: { understand: 2, apply: 4 },
        points: 0.5,
      },
    ],
  },
  {
    id: "dinh-ki",
    name: "Kiểm tra định kì THCS, THPT",
    grades: [6, 12],
    minutes: 90,
    note: "Theo ma trận tham khảo của Công văn 7991/BGDĐT-GDTrH: trắc nghiệm 7 điểm, tự luận 3 điểm.",
    parts: [
      { title: "Chọn một đáp án", type: "single", levels: { recall: 12 }, points: 0.25 },
      { title: "Đúng/sai bốn ý", type: "statements", levels: { understand: 2 }, points: 1 },
      { title: "Trả lời ngắn", type: "short", levels: { understand: 4 }, points: 0.5 },
      { title: "Tự luận", type: "essay", levels: { understand: 1, apply: 2 }, points: 1 },
    ],
  },
  {
    id: "vao-10",
    name: "Thi vào lớp 10, toàn tự luận",
    grades: [9, 9],
    minutes: 120,
    note: "Mỗi tỉnh một cấu trúc. Đối chiếu số bài và điểm với thông báo của Sở trước khi dùng.",
    parts: [
      {
        title: "Tự luận",
        type: "essay",
        levels: { recall: 1, understand: 2, apply: 2 },
        points: 2,
      },
    ],
  },
  {
    id: "tieu-hoc",
    name: "Kiểm tra cuối kì tiểu học",
    grades: [1, 5],
    minutes: 40,
    note: "Ba mức như Thông tư 27/2020/TT-BGDĐT. Số câu là gợi ý, trường có ma trận riêng thì sửa theo.",
    parts: [
      {
        title: "Chọn một đáp án",
        type: "single",
        levels: { recall: 4, understand: 2 },
        points: 0.5,
      },
      { title: "Điền ô trống", type: "fill", levels: { recall: 1, understand: 1 }, points: 1 },
      { title: "Đặt tính rồi tính", type: "column", levels: { recall: 2 }, points: 1 },
      {
        title: "Bài toán có lời văn",
        type: "essay",
        levels: { understand: 1, apply: 1 },
        points: 1.5,
      },
    ],
  },
];
export const framePoints = (frame: ExamFrame) =>
  frame.parts.reduce(
    (sum, p) => sum + p.points * Object.values(p.levels).reduce((a, b) => a + b, 0),
    0,
  );
