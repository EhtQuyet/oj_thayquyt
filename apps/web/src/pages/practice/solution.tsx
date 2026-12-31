import { type CodeLanguage, codeLanguageSchema, type Solution } from "@thayquyt/contracts";
import { Button, CodeLines } from "@thayquyt/ui";
import { useState } from "react";
import { FILE_NAMES, practice } from "../../lib/problems.ts";
import { VideoFrame } from "../../video.tsx";

type Shown = "closed" | "loading" | "early" | "error" | Solution;

/** Lời giải của người ra đề, đặt cuối đề bài. Máy chủ quyết định đã tới lúc xem hay chưa. */
export function SolutionBox({ slug, signedIn }: { slug: string; signedIn: boolean }) {
  const [shown, setShown] = useState<Shown>("closed");
  const rule =
    "Mở khi em đã giải đúng bài này, hoặc khi bài giao hết hạn và không nhận nộp muộn nữa.";
  async function open() {
    setShown("loading");
    try {
      setShown((await practice.solution(slug)) ?? "early");
    } catch {
      setShown("error");
    }
  }
  return (
    <section className="mt-8 max-w-[68ch] border-t border-ke pt-6">
      <h2 className="mb-2 text-xl">Lời giải</h2>
      {typeof shown === "object" ? (
        <SolutionView solution={shown} />
      ) : (
        <>
          <p role="status" className="mb-4">
            {shown === "early"
              ? `Chưa tới lúc xem. ${rule} Đang làm bài có tính giờ thì chưa xem được.`
              : shown === "error"
                ? "Chưa tải được lời giải. Kiểm tra mạng rồi thử lại."
                : signedIn
                  ? rule
                  : "Đăng nhập và giải đúng bài này thì xem được lời giải."}
          </p>
          {signedIn && (
            <Button
              icon="view"
              variant="secondary"
              disabled={shown === "loading"}
              onClick={() => void open()}
            >
              {shown === "loading" ? "Đang mở" : "Xem lời giải"}
            </Button>
          )}
        </>
      )}
    </section>
  );
}

/** Phần chữ rồi tới code mẫu. Có hai ngôn ngữ thì chọn được. */
export function SolutionView({ solution }: { solution: Solution }) {
  const codes = codeLanguageSchema.options.filter((code) => solution[code] !== "");
  const [picked, setPicked] = useState<CodeLanguage | null>(null);
  const language = picked && codes.includes(picked) ? picked : codes[0];
  return (
    <div className="grid gap-5">
      {solution.video && <VideoFrame link={solution.video} title="Video chữa bài" />}
      {solution.text && <p className="tq-doc whitespace-pre-line wrap-anywhere">{solution.text}</p>}
      {language && (
        <div className="tq-dem tq-khung min-w-0">
          <fieldset className="flex border-b border-ke">
            <legend className="sr-only">Code mẫu</legend>
            {codes.map((code) => (
              <label key={code} className="tq-tab">
                <input
                  type="radio"
                  name="code-mau"
                  className="sr-only"
                  checked={code === language}
                  onChange={() => setPicked(code)}
                />
                {FILE_NAMES[code]}
              </label>
            ))}
          </fieldset>
          <CodeLines code={solution[language]} />
        </div>
      )}
    </div>
  );
}
