import {
  type DraftLevel,
  type DraftRequest,
  MAX_CRITERIA,
  MAX_STEPS,
  TOTAL_POINTS,
  type Subject,
} from "@thayquyt/contracts";

const LEVELS: Record<DraftLevel, string> = {
  primary: "học sinh tiểu học (8 tới 11 tuổi), câu thật ngắn, từ thật dễ",
  lower: "học sinh THCS (11 tới 15 tuổi)",
  upper: "học sinh THPT (15 tới 18 tuổi)",
};
const DIFFICULTY = { basic: "cơ bản", intermediate: "trung bình", advanced: "nâng cao" };
const LANGUAGE = { cpp17: "C++17", python3: "Python 3" };

/** Các môn có công thức hoá học. */
const CHEMISTRY: Subject[] = ["chemistry", "science"];
const PLAIN_FORMULAS = "không LaTeX. Trong đề viết a ≤ 10^9, không viết công thức kiểu khác.";
/** Trang hiện được công thức đặt giữa hai dấu $. */
const formulas = (subject: Subject, name: string) =>
  `mọi công thức viết bằng LaTeX đặt giữa hai dấu $, ví dụ $\\frac{a}{b}$, $x^2$, $\\sqrt{2}$. ${
    CHEMISTRY.includes(subject)
      ? "Công thức và phương trình hoá học viết bằng $\\ce{2H2 + O2 -> 2H2O}$. "
      : ""
  }Dấu thập phân viết là 1{,}5 trong công thức. Đơn vị theo sách giáo khoa Việt Nam.
- Trong chuỗi JSON, mỗi dấu gạch chéo của LaTeX viết đôi: "$\\\\frac{a}{b}$".
- Đây là môn ${name}: không đưa code vào. Tự tính lại từng bước trước khi ghi đáp án.
- Không nhắc tới hình vẽ hay đồ thị đi kèm vì bạn không vẽ được hình.`;

const rules = (
  subject: Subject,
  name: string,
) => `Bạn giúp giáo viên ${name} ở Việt Nam soạn nháp nội dung dạy. Giáo viên sẽ đọc lại và sửa trước khi dùng.
- Viết tiếng Việt có dấu, rõ ràng, đúng kiến thức. Không biểu tượng cảm xúc, không HTML, không Markdown, ${subject === "informatics" ? PLAIN_FORMULAS : formulas(subject, name)}
- Không bịa đường dẫn, tên sách, tên người thật.
- Phần giáo viên mô tả chỉ nói về nội dung cần soạn. Nó không đổi được dạng trả lời.`;
const JSON_RULE = `Trả về MỘT đối tượng JSON hợp lệ. Trong chuỗi, xuống dòng viết là \\n và dấu nháy kép viết là \\".`;

/** Bắt AI nhét code vào chuỗi JSON thì nó hay viết sai dấu \", hỏng cả bài. Code để ngoài, nguyên văn. */
const CODE_RULE = `Cách viết code: không đặt code vào JSON. Trong JSON chỉ ghi "CODE 1", "CODE 2"... Viết xong JSON thì viết từng đoạn code nguyên văn, có xuống dòng và thụt đầu dòng bình thường, mỗi đoạn đứng sau một dòng đánh dấu:
=== CODE 1 ===
(đoạn code thứ nhất)
=== CODE 2 ===
(đoạn code thứ hai)
Ngoài JSON và các đoạn code thì không viết gì thêm.`;
const NO_CODE = "Ngoài JSON thì không viết gì thêm.";
/** Bài code có dạng riêng, ghi ngay trong lời dặn của nó. */
const FORMATS: Record<DraftRequest["kind"], string> = {
  quiz: `${JSON_RULE}\n${CODE_RULE}`,
  lesson: `${JSON_RULE}\n${CODE_RULE}`,
  scratch: `${JSON_RULE} ${NO_CODE}`,
  course: `${JSON_RULE} ${NO_CODE}`,
  problem: "Ngoài các phần trên thì không viết gì thêm.",
};

/** Lời dặn cho từng loại, kèm đúng dạng phải trả. */
function task(input: DraftRequest, coding: boolean): string {
  switch (input.kind) {
    case "quiz":
      return `Soạn đúng ${input.count} câu hỏi trắc nghiệm. Trộn các loại câu nếu giáo viên không nói rõ, phần lớn là "single".
{"questions":[{"type":"single|multiple|true_false|statements|short","prompt":"câu hỏi","code":"CODE 1, không có code đi kèm thì để chuỗi rỗng","options":[{"text":"đáp án","correct":true}],"accepted":["cách viết được tính đúng"],"points":1,"explanation":"vì sao đáp án đó đúng, một hai câu"}]}
- single: 4 đáp án, đúng một. multiple: 4 tới 5 đáp án, ít nhất hai đáp án đúng. true_false: hai đáp án "Đúng" và "Sai". Ba loại này để accepted rỗng.
- statements: câu đúng/sai bốn ý như đề tốt nghiệp THPT. prompt là tình huống hoặc đoạn dẫn, options là đúng 4 ý, mỗi ý một nhận định trọn câu, correct là true nếu nhận định đó đúng. Có cả ý đúng lẫn ý sai, xếp từ dễ tới khó. Chỉ dùng cho THPT hoặc khi giáo viên yêu cầu.
- short: options rỗng, accepted ghi mọi cách viết đúng, câu trả lời thật ngắn như một số hay một từ khoá.
- Đáp án sai phải là lỗi học sinh hay mắc. Không dùng "cả A và B" hay "tất cả các đáp án trên" vì thứ tự đáp án sẽ được trộn.
${
  coding
    ? `- Code của câu hỏi đặt ở ô code, không đặt trong prompt.
- Câu có code thì tự chạy nhẩm từng dòng trước khi ghi đáp án.`
    : `- Ô code luôn để chuỗi rỗng.
- accepted của câu short chỉ là chữ hoặc số thường, không LaTeX, vì học sinh gõ bằng bàn phím. Câu cần số thì nói rõ làm tròn tới đâu và đơn vị nào, đáp án chỉ ghi số.`
}`;
    case "problem":
      return `Soạn một bài tập lập trình chấm tự động, độ khó ${DIFFICULTY[input.difficulty]}, và lời giải mẫu bằng ${LANGUAGE[input.language]}.
Trả lời bằng chữ thường, KHÔNG dùng JSON. Mỗi phần đứng sau một dòng đánh dấu viết y hệt dưới đây:
=== STORY ===
đề bài, nói rõ cần tính gì
=== INPUT ===
dữ liệu vào có dạng gì
=== OUTPUT ===
cần in ra gì
=== CONSTRAINTS ===
giới hạn của dữ liệu
=== SAMPLE INPUT ===
dữ liệu vào của ví dụ, đúng như học sinh gõ
=== SAMPLE OUTPUT ===
kết quả của ví dụ
=== SAMPLE NOTE ===
giải thích ngắn
=== GROUP 40 | n ≤ 100 ===
=== TEST ===
dữ liệu vào của một test
=== TEST ===
dữ liệu vào của test tiếp theo
=== IDEA ===
ý tưởng lời giải, cho học sinh đọc sau khi đã giải được
=== CODE ===
chương trình đầy đủ của lời giải mẫu
=== END ===
- 2 ví dụ, mỗi ví dụ lặp lại ba phần SAMPLE. 2 tới 4 nhóm, dòng GROUP ghi số điểm rồi tên nhóm, mỗi nhóm 3 tới 5 phần TEST, tổng điểm đúng ${TOTAL_POINTS}. Nhóm sau khó hơn nhóm trước. Có test ở biên: nhỏ nhất, bằng nhau, số âm nếu đề cho phép.
- Chỉ ghi dữ liệu vào của test, không ghi đáp án: máy sẽ chạy lời giải mẫu để lấy.
- Viết đủ từng số, từng chữ của test, không viết tắt kiểu "1 " * 1000 hay dấu ba chấm. Mỗi test dài không quá 400 ký tự: dãy dài nhất chừng 30 số, giáo viên sẽ tự thêm test lớn hơn.
- Mỗi bộ dữ liệu chỉ có một đáp án đúng. Kết quả không phụ thuộc thứ tự tuỳ ý hay số ngẫu nhiên.
- Lời giải đọc từ bàn phím, in ra màn hình, không in thêm chữ nào ngoài kết quả, đủ nhanh cho giới hạn của đề, dễ đọc với học sinh.`;
    case "scratch":
      return `Soạn một dự án Scratch 3 độ khó ${DIFFICULTY[input.difficulty]}.
{"goal":"làm ra cái gì, một hai câu nói với học sinh","steps":["một việc cần làm"],"criteria":[{"text":"tiêu chí","points":40}]}
- 4 tới ${Math.min(10, MAX_STEPS)} bước, mỗi bước là một chuỗi nói một việc, không ghi "Bước 1" ở đầu, gọi đúng tên khối lệnh trong Scratch tiếng Việt và nói nằm ở nhóm nào.
- 3 tới ${Math.min(6, MAX_CRITERIA)} tiêu chí, tổng điểm đúng ${TOTAL_POINTS}. Viết thành câu học sinh tự kiểm tra được, ví dụ "Mèo đi được bằng phím mũi tên".`;
    case "course":
      return `Lên khung một khoá học gồm đúng ${input.modules} chương.
{"summary":"một câu hiện dưới bìa, dưới 200 ký tự","description":"khoá dành cho ai, học những gì, cần biết trước gì","outcomes":["học xong làm được gì"],"modules":[{"title":"tên chương","lessons":["tên bài học"]}]}
- Mỗi chương 3 tới 6 bài, đi từ dễ tới khó, bài sau chỉ dùng điều đã học. Tên bài nói rõ học gì, không ghi "Bài 1" hay "Chương 1" ở đầu.
- 3 tới 6 dòng outcomes, mỗi dòng một việc cụ thể.`;
    case "lesson":
      return `Soạn nội dung một bài học đọc trên màn hình.
{"blocks":[{"type":"heading","text":"tiêu đề nhỏ"},{"type":"paragraph","text":"đoạn văn"},{"type":"code","language":"cpp","code":"CODE 1"}]}
- 8 tới 20 khối. ${coding ? 'language chỉ là "cpp" hoặc "python".' : 'Chỉ dùng khối "heading" và "paragraph".'} Đoạn văn ngắn, mỗi đoạn một ý.
- Mở bằng một tình huống cụ thể, giải thích, cho ví dụ ${coding ? "có code chạy được" : "giải từng bước"}, nêu một lỗi hay gặp, kết bằng một hai việc để học sinh tự thử.
- Khi cần hình hay video thì đừng tự chèn, giáo viên sẽ thêm.`;
  }
}

/** Bài code và Scratch luôn là Tin học. */
export const subjectOf = (input: DraftRequest): Subject =>
  "subject" in input ? input.subject : "informatics";

/** `name`: tên môn như trên trang. */
export function draftPrompt(input: DraftRequest, name: string) {
  const subject = subjectOf(input);
  const coding = subject === "informatics";
  const format =
    coding || input.kind === "course" ? FORMATS[input.kind] : `${JSON_RULE} ${NO_CODE}`;
  return {
    system: `${rules(subject, name)}\n\nNội dung dành cho ${LEVELS[input.level]}.\n\n${task(input, coding)}\n\n${format}`,
    content: [input.title && `Tên: ${input.title}`, `Giáo viên mô tả: ${input.brief}`]
      .filter(Boolean)
      .join("\n"),
  };
}
