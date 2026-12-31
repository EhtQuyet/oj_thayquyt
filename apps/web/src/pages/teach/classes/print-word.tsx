import {
  canShuffleQuestions,
  type Question,
  type QuestionImages,
  type Subject,
} from "@thayquyt/contracts";
import { Button, Dialog, TextField } from "@thayquyt/ui";
import { useState } from "react";
import { saveFile } from "../../../lib/sheet.ts";
import { subjectLine } from "../../../lib/subjects.ts";

const MAX_CODES = 24;
const SCHOOL = "thayquyt-ten-truong";
const remembered = () => {
  try {
    return localStorage.getItem(SCHOOL) ?? "";
  } catch {
    return "";
  }
};

interface Paper {
  id: string;
  title: string;
  subject: Subject;
  grade: number | null;
  durationMinutes: number | null;
  questions: Question[];
  images: QuestionImages;
  /** Bài lập trình của kỳ thi, chấm bằng máy nên không in ra giấy. */
  problems?: unknown[];
}

/** Nút in một đề ra Word. Chỉ dùng bản đã lưu, nên đang sửa dở thì phải lưu trước. */
export function PrintWord({ paper, unsaved = false }: { paper: Paper; unsaved?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        icon="file"
        variant="secondary"
        aria-haspopup="dialog"
        disabled={unsaved || paper.questions.length === 0}
        title={unsaved ? "Lưu trước rồi mới in được" : undefined}
        onClick={() => setOpen(true)}
      >
        In ra Word
      </Button>
      {open && (
        <Dialog title="In đề ra Word" onClose={() => setOpen(false)}>
          <Options paper={paper} />
        </Dialog>
      )}
    </>
  );
}

function Options({ paper }: { paper: Paper }) {
  const [school, setSchool] = useState(remembered);
  const [title, setTitle] = useState(paper.title);
  const [minutes, setMinutes] = useState(String(paper.durationMinutes ?? ""));
  const [count, setCount] = useState("4");
  const [first, setFirst] = useState("101");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ bad: boolean; text: string } | null>(null);

  const left = paper.problems?.length ?? 0;
  const codes = Number(count);
  const from = Number(first);
  const wrong =
    !Number.isInteger(codes) || codes < 1 || codes > MAX_CODES
      ? `Số mã đề từ 1 tới ${MAX_CODES}.`
      : !Number.isInteger(from) || from < 1 || from > 9000
        ? "Mã đầu tiên là một số từ 1 tới 9000."
        : minutes.trim() !== "" && !(Number(minutes) > 0)
          ? "Thời gian là một số phút, hoặc bỏ trống."
          : null;

  async function make(what: "paper" | "answers") {
    setBusy(true);
    setNote(null);
    try {
      localStorage.setItem(SCHOOL, school.trim());
    } catch {
      // Lần sau gõ lại tên trường.
    }
    try {
      const [{ examVersions }, word] = await Promise.all([
        import("../../../lib/exam-codes.ts"),
        import("../../../lib/exam-word.ts"),
      ]);
      const info = {
        title: title.trim() || paper.title,
        school: school.trim(),
        subject: subjectLine(paper),
        minutes: minutes.trim() === "" ? null : Number(minutes),
      };
      const versions = examVersions(paper.questions, { count: codes, first: from, seed: paper.id });
      if (what === "answers") {
        saveFile(`Đáp án ${info.title}.docx`, word.answerFile(info, versions));
      } else {
        const { pictures, lost } = await word.loadPictures(paper.questions, paper.images);
        saveFile(`${info.title}.docx`, word.paperFile(info, versions, pictures));
        if (lost > 0) {
          setNote({ bad: true, text: `Có ${lost} hình không tải được nên không nằm trong tệp.` });
          return;
        }
      }
      setNote({ bad: false, text: what === "paper" ? "Đã tải tệp đề." : "Đã tải tệp đáp án." });
    } catch {
      setNote({ bad: true, text: "Chưa tạo được tệp. Kiểm tra mạng rồi thử lại." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5">
      {left > 0 && (
        <p>Kỳ thi có {left} bài lập trình. Tệp Word chỉ có phần câu hỏi, không có các bài này.</p>
      )}
      <TextField
        name="in-truong"
        label="Tên trường"
        hint="In ở góc trái. Bỏ trống được."
        maxLength={100}
        value={school}
        onChange={(e) => setSchool(e.target.value)}
      />
      <TextField
        name="in-ten"
        label="Tên bài kiểm tra"
        maxLength={120}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <div className="grid grid-cols-3 items-end gap-4">
        <TextField
          name="in-so-ma"
          label="Số mã đề"
          inputMode="numeric"
          value={count}
          onChange={(e) => setCount(e.target.value)}
        />
        <TextField
          name="in-ma-dau"
          label="Mã đầu tiên"
          inputMode="numeric"
          value={first}
          onChange={(e) => setFirst(e.target.value)}
        />
        <TextField
          name="in-phut"
          label="Số phút"
          inputMode="numeric"
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
        />
      </div>
      <p className={wrong ? "text-but-do" : "text-muc-nhat"}>
        {wrong ??
          (codes === 1
            ? "Một mã thì không đảo câu và đáp án."
            : `Mã ${from} tới ${from + codes - 1}, ${canShuffleQuestions(paper.questions) ? "mỗi mã đảo câu và đảo đáp án một kiểu" : "mỗi mã chỉ đảo đáp án, vì đề có câu gọi câu khác theo số"}. In lại lần sau vẫn ra đúng các mã này, miễn là đề chưa sửa.`)}
      </p>
      {note && (
        <p role={note.bad ? "alert" : "status"} className={note.bad ? "text-but-do" : "text-la"}>
          {note.text}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button disabled={busy || wrong !== null} onClick={() => void make("paper")}>
          {busy ? "Đang tạo tệp" : "Tải tệp đề"}
        </Button>
        <Button
          icon="check"
          variant="secondary"
          disabled={busy || wrong !== null}
          onClick={() => void make("answers")}
        >
          Tải tệp đáp án
        </Button>
      </div>
    </div>
  );
}
