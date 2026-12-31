import { z } from "zod";
import { id } from "./fields.ts";
import { type Subject, subjectSchema } from "./subjects.ts";

/** Ba mạch kiến thức của môn Toán trong Chương trình giáo dục phổ thông 2018. */
export const strandSchema = z.enum(["number", "geometry", "data"]);
export type Strand = z.infer<typeof strandSchema>;
export interface CurriculumTopic {
  strand: Strand;
  name: string;
}

/** Chủ đề theo lớp. Câu hỏi gắn đúng tên này thì hiện lên bản đồ kiến thức của học sinh. */
const MATH: Record<number, CurriculumTopic[]> = {
  1: [
    { strand: "number", name: "Các số đến 10" },
    { strand: "number", name: "Cộng, trừ trong phạm vi 10" },
    { strand: "number", name: "Các số đến 100" },
    { strand: "number", name: "Cộng, trừ không nhớ trong phạm vi 100" },
    { strand: "geometry", name: "Nhận biết hình phẳng và hình khối" },
    { strand: "geometry", name: "Đo độ dài, xăng-ti-mét" },
    { strand: "geometry", name: "Xem đồng hồ, các ngày trong tuần" },
  ],
  2: [
    { strand: "number", name: "Các số đến 1000" },
    { strand: "number", name: "Cộng, trừ có nhớ trong phạm vi 100" },
    { strand: "number", name: "Cộng, trừ trong phạm vi 1000" },
    { strand: "number", name: "Bảng nhân, bảng chia 2 và 5" },
    { strand: "number", name: "Bài toán nhiều hơn, ít hơn" },
    { strand: "geometry", name: "Đường gấp khúc, hình tứ giác" },
    { strand: "geometry", name: "Đơn vị đo độ dài, khối lượng, dung tích" },
    { strand: "geometry", name: "Giờ, phút, ngày, tháng" },
    { strand: "data", name: "Biểu đồ tranh, có thể và chắc chắn" },
  ],
  3: [
    { strand: "number", name: "Bảng nhân, bảng chia 3 đến 9" },
    { strand: "number", name: "Các số đến 100 000" },
    { strand: "number", name: "Cộng, trừ trong phạm vi 100 000" },
    { strand: "number", name: "Nhân, chia với số có một chữ số" },
    { strand: "number", name: "Biểu thức số, tìm thành phần chưa biết" },
    { strand: "number", name: "Làm quen với phân số" },
    { strand: "geometry", name: "Góc vuông, góc không vuông" },
    { strand: "geometry", name: "Chu vi hình chữ nhật, hình vuông" },
    { strand: "geometry", name: "Diện tích hình chữ nhật, hình vuông" },
    { strand: "geometry", name: "Đơn vị đo và thời gian" },
    { strand: "data", name: "Bảng số liệu và khả năng xảy ra" },
  ],
  4: [
    { strand: "number", name: "Số tự nhiên, dãy số tự nhiên" },
    { strand: "number", name: "Bốn phép tính với số tự nhiên" },
    { strand: "number", name: "Tính chất phép tính, tính thuận tiện" },
    { strand: "number", name: "Trung bình cộng, tổng và hiệu" },
    { strand: "number", name: "Phân số, rút gọn, quy đồng" },
    { strand: "number", name: "Cộng, trừ, nhân, chia phân số" },
    { strand: "geometry", name: "Góc nhọn, góc tù, góc bẹt" },
    { strand: "geometry", name: "Hai đường thẳng vuông góc, song song" },
    { strand: "geometry", name: "Hình bình hành, hình thoi" },
    { strand: "geometry", name: "Đơn vị đo diện tích, khối lượng, thời gian" },
    { strand: "data", name: "Biểu đồ cột, dãy số liệu" },
  ],
  5: [
    { strand: "number", name: "Hỗn số, phân số thập phân" },
    { strand: "number", name: "Số thập phân" },
    { strand: "number", name: "Bốn phép tính với số thập phân" },
    { strand: "number", name: "Tỉ số, tỉ số phần trăm" },
    { strand: "number", name: "Tổng và tỉ, hiệu và tỉ" },
    { strand: "geometry", name: "Diện tích hình tam giác, hình thang" },
    { strand: "geometry", name: "Chu vi, diện tích hình tròn" },
    { strand: "geometry", name: "Hình hộp chữ nhật, hình lập phương" },
    { strand: "geometry", name: "Số đo thời gian, vận tốc" },
    { strand: "data", name: "Biểu đồ hình quạt, xác suất thực nghiệm" },
  ],
  6: [
    { strand: "number", name: "Tập hợp, số tự nhiên" },
    { strand: "number", name: "Luỹ thừa, thứ tự phép tính" },
    { strand: "number", name: "Chia hết, số nguyên tố, ƯCLN, BCNN" },
    { strand: "number", name: "Số nguyên" },
    { strand: "number", name: "Phân số" },
    { strand: "number", name: "Số thập phân, tỉ số phần trăm" },
    { strand: "geometry", name: "Hình phẳng trong thực tiễn" },
    { strand: "geometry", name: "Tính đối xứng của hình phẳng" },
    { strand: "geometry", name: "Điểm, đường thẳng, đoạn thẳng, góc" },
    { strand: "data", name: "Dữ liệu, biểu đồ, xác suất thực nghiệm" },
  ],
  7: [
    { strand: "number", name: "Số hữu tỉ" },
    { strand: "number", name: "Số thực, căn bậc hai số học" },
    { strand: "number", name: "Tỉ lệ thức, đại lượng tỉ lệ" },
    { strand: "number", name: "Biểu thức đại số, đa thức một biến" },
    { strand: "geometry", name: "Góc và đường thẳng song song" },
    { strand: "geometry", name: "Tam giác bằng nhau" },
    { strand: "geometry", name: "Quan hệ trong tam giác, đường đồng quy" },
    { strand: "geometry", name: "Hình lăng trụ đứng" },
    { strand: "data", name: "Biểu đồ, biến cố, xác suất" },
  ],
  8: [
    { strand: "number", name: "Đa thức nhiều biến, hằng đẳng thức" },
    { strand: "number", name: "Phân thức đại số" },
    { strand: "number", name: "Phương trình bậc nhất một ẩn" },
    { strand: "number", name: "Hàm số bậc nhất và đồ thị" },
    { strand: "geometry", name: "Tứ giác" },
    { strand: "geometry", name: "Định lí Thalès, tam giác đồng dạng" },
    { strand: "geometry", name: "Định lí Pythagore" },
    { strand: "geometry", name: "Hình chóp tam giác đều, tứ giác đều" },
    { strand: "data", name: "Số liệu thống kê, xác suất" },
  ],
  9: [
    { strand: "number", name: "Hệ hai phương trình bậc nhất hai ẩn" },
    { strand: "number", name: "Bất phương trình bậc nhất một ẩn" },
    { strand: "number", name: "Căn bậc hai, căn bậc ba" },
    { strand: "number", name: "Hàm số y = ax²" },
    { strand: "number", name: "Phương trình bậc hai, định lí Viète" },
    { strand: "geometry", name: "Hệ thức lượng trong tam giác vuông" },
    { strand: "geometry", name: "Đường tròn, tiếp tuyến" },
    { strand: "geometry", name: "Góc nội tiếp, tứ giác nội tiếp" },
    { strand: "geometry", name: "Hình trụ, hình nón, hình cầu" },
    { strand: "data", name: "Tần số, tần số tương đối, xác suất" },
  ],
  10: [
    { strand: "number", name: "Mệnh đề, tập hợp" },
    { strand: "number", name: "Bất phương trình bậc nhất hai ẩn" },
    { strand: "number", name: "Hàm số bậc hai" },
    { strand: "number", name: "Dấu của tam thức bậc hai" },
    { strand: "number", name: "Đại số tổ hợp, nhị thức Newton" },
    { strand: "geometry", name: "Hệ thức lượng trong tam giác" },
    { strand: "geometry", name: "Vectơ" },
    { strand: "geometry", name: "Toạ độ trong mặt phẳng" },
    { strand: "geometry", name: "Ba đường conic" },
    { strand: "data", name: "Số đặc trưng của mẫu số liệu" },
    { strand: "data", name: "Xác suất cổ điển" },
  ],
  11: [
    { strand: "number", name: "Hàm số và phương trình lượng giác" },
    { strand: "number", name: "Dãy số, cấp số cộng, cấp số nhân" },
    { strand: "number", name: "Giới hạn, hàm số liên tục" },
    { strand: "number", name: "Hàm số mũ, hàm số lôgarit" },
    { strand: "number", name: "Đạo hàm" },
    { strand: "geometry", name: "Quan hệ song song trong không gian" },
    { strand: "geometry", name: "Quan hệ vuông góc trong không gian" },
    { strand: "geometry", name: "Khoảng cách, góc, thể tích" },
    { strand: "data", name: "Mẫu số liệu ghép nhóm" },
    { strand: "data", name: "Biến cố hợp, giao, độc lập" },
  ],
  12: [
    { strand: "number", name: "Tính đơn điệu, cực trị, giá trị lớn nhất" },
    { strand: "number", name: "Tiệm cận, khảo sát đồ thị" },
    { strand: "number", name: "Nguyên hàm" },
    { strand: "number", name: "Tích phân và ứng dụng" },
    { strand: "geometry", name: "Vectơ và toạ độ trong không gian" },
    { strand: "geometry", name: "Phương trình mặt phẳng" },
    { strand: "geometry", name: "Phương trình đường thẳng trong không gian" },
    { strand: "geometry", name: "Phương trình mặt cầu" },
    { strand: "data", name: "Phương sai, độ lệch chuẩn ghép nhóm" },
    { strand: "data", name: "Xác suất có điều kiện" },
  ],
};
export const curriculumOf = (subject: Subject, grade: number | null): CurriculumTopic[] =>
  subject === "math" && grade !== null ? (MATH[grade] ?? []) : [];

/** Từ mức này trở lên, với đủ số câu, thì coi là vững. Dưới mức kia thì cần ôn. */
export const MASTERY = { needs: 3, strong: 80, weak: 50 } as const;
export const masteryStateSchema = z.enum(["new", "weak", "growing", "strong"]);
export type MasteryState = z.infer<typeof masteryStateSchema>;
export const masteryOf = (count: number, percent: number): MasteryState =>
  count === 0
    ? "new"
    : percent < MASTERY.weak
      ? "weak"
      : percent >= MASTERY.strong && count >= MASTERY.needs
        ? "strong"
        : "growing";

export const masteryQuerySchema = z.object({
  subject: subjectSchema,
  grade: z.coerce.number().int().min(1).max(12).optional(),
});
export const masteryTopicSchema = z.object({
  name: z.string(),
  /** null: chủ đề thầy cô tự đặt, không có trong chương trình. */
  strand: strandSchema.nullable(),
  /** Số câu khác nhau em đã làm. */
  count: z.number().int(),
  /** Trung bình phần điểm được, từ 0 tới 100, tính lần làm sau cùng của mỗi câu. */
  percent: z.number().int(),
  state: masteryStateSchema,
  /** Các bộ đang mở có câu thuộc chủ đề này. */
  practice: z.array(z.object({ id, title: z.string(), questions: z.number().int() })),
});
export type MasteryTopic = z.infer<typeof masteryTopicSchema>;
export const masterySchema = z.object({
  /** Lớp đang xem; null khi môn chưa có gì. */
  grade: z.number().int().nullable(),
  grades: z.array(z.number().int()),
  topics: z.array(masteryTopicSchema),
});
export type Mastery = z.infer<typeof masterySchema>;
export const masteryResponseSchema = z.object({ data: masterySchema });

/** Cả lớp theo từng chủ đề. Nêu tên em cần ôn để thầy cô giúp, không xếp thứ hạng. */
export const classMasterySchema = z.object({
  members: z.number().int(),
  topics: z.array(
    z.object({
      name: z.string(),
      strand: strandSchema.nullable(),
      /** Số em đã làm câu thuộc chủ đề này. */
      tried: z.number().int(),
      percent: z.number().int(),
      strong: z.number().int(),
      weak: z.array(z.object({ id, name: z.string(), percent: z.number().int() })),
    }),
  ),
});
export type ClassMastery = z.infer<typeof classMasterySchema>;
export const classMasteryResponseSchema = z.object({ data: classMasterySchema });
