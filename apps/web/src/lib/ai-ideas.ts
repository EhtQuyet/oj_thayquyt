import type { Subject } from "@thayquyt/contracts";

interface Ideas {
  quiz: string[];
  course: string[];
  lesson: string[];
}
const IDEAS: Partial<Record<Subject, Ideas>> = {
  informatics: {
    quiz: [
      "Vòng lặp for trong C++: đếm số lần lặp, tìm lỗi chạy thừa một vòng. Có vài câu đọc code.",
      "Câu đúng/sai bốn ý theo dạng đề tốt nghiệp về mạng máy tính và Internet.",
    ],
    course: [
      "Khoá C++ cho lớp 8 chưa học lập trình, 12 buổi, cuối khoá viết được trò chơi đoán số.",
      "Ôn thi học sinh giỏi tỉnh: đệ quy, sắp xếp, quy hoạch động. Các em đã quen với mảng.",
    ],
    lesson: ["Biến là gì, khai báo int, lỗi hay gặp là quên gán giá trị."],
  },
  math: {
    quiz: [
      "Lớp 9, phương trình bậc hai và hệ thức Viète: tính delta, tổng và tích hai nghiệm. Có vài câu trả lời ngắn.",
      "Câu đúng/sai bốn ý theo dạng đề tốt nghiệp về đơn điệu và cực trị của hàm số.",
    ],
    course: [
      "Ôn thi vào 10 môn Toán, 12 buổi: rút gọn biểu thức, hệ phương trình, bài toán thực tế.",
    ],
    lesson: [
      "Giải phương trình bậc hai bằng công thức nghiệm, lỗi hay gặp là sai dấu khi tính delta.",
    ],
  },
  physics: {
    quiz: [
      "Lớp 10, chuyển động thẳng biến đổi đều: tính vận tốc, quãng đường. Có vài câu trả lời ngắn.",
      "Câu đúng/sai bốn ý về định luật Ôm cho đoạn mạch, có số liệu cụ thể.",
    ],
    course: ["Vật lí lớp 10 phần động học và động lực học, 10 buổi, mỗi buổi có bài tập vận dụng."],
    lesson: ["Định luật II Newton, ví dụ đẩy xe hàng, lỗi hay gặp là quên đổi đơn vị khối lượng."],
  },
  chemistry: {
    quiz: [
      "Cân bằng phương trình phản ứng oxi hoá khử lớp 10, có vài câu tính số mol.",
      "Câu đúng/sai bốn ý theo dạng đề tốt nghiệp về ester và lipid.",
    ],
    course: ["Hoá học lớp 10: cấu tạo nguyên tử, bảng tuần hoàn, liên kết hoá học, 10 buổi."],
    lesson: ["Mol là gì, đổi giữa khối lượng và số mol, lỗi hay gặp là tính sai khối lượng mol."],
  },
};

/** Yêu cầu mẫu cho AI theo từng môn, bấm là điền vào ô. Môn chưa có mẫu riêng thì gợi ý chung. */
export const aiIdeas = (subject: Subject): Ideas =>
  IDEAS[subject] ?? {
    quiz: [
      "Lớp 7, mười câu ôn bài vừa học, từ dễ tới khó, có vài câu áp dụng vào tình huống thật.",
      "Câu đúng/sai bốn ý, mỗi ý kiểm tra một chỗ các em hay nhầm.",
    ],
    course: ["Khoá ôn tập một học kì, 10 buổi, mỗi buổi một chủ đề và một bài tự kiểm tra."],
    lesson: [
      "Mở bằng một tình huống quen thuộc, giải thích ngắn, nêu một chỗ các em hay hiểu sai.",
    ],
  };
