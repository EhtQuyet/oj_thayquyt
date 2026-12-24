import type { Checker, ProblemDetail, Statement } from "@thayquyt/contracts";
import { IconButton } from "@thayquyt/ui";
import { type ReactNode, useState } from "react";
import { checkerNote } from "../../lib/problems.ts";

/** Đề bài đúng như học sinh đọc. Mọi chữ là văn bản thường, không có HTML. */
export function StatementView({
  statement,
  checker,
  scoring,
}: {
  statement: Statement;
  checker: Checker;
  scoring: ProblemDetail["scoring"];
}) {
  const { story, inputFormat, outputFormat, constraints, samples } = statement;
  const note = checkerNote(checker);
  return (
    <div className="grid max-w-[68ch] gap-6">
      <Text>{story}</Text>
      <Part title="Dữ liệu vào">
        <Text>{inputFormat}</Text>
      </Part>
      <Part title="Kết quả">
        <Text>{outputFormat}</Text>
        {note && <p className="mt-2 text-muc-nhat">{note}</p>}
      </Part>
      {constraints && (
        <Part title="Ràng buộc">
          <Text>{constraints}</Text>
        </Part>
      )}
      <Part title="Ví dụ">
        <ol className="grid gap-5">
          {samples.map((sample, i) => (
            <li key={i} className="min-w-0">
              <div className="tq-dem tq-khung grid sm:grid-cols-2">
                <Data name="Vào" value={sample.input} />
                <Data name="Ra" value={sample.output} />
              </div>
              {sample.note && (
                <div className="mt-3">
                  <Text>{sample.note}</Text>
                </div>
              )}
            </li>
          ))}
        </ol>
      </Part>
      {scoring.length > 0 && (
        <Part title="Cách tính điểm">
          <p>Đúng hết các test trong một phần thì được trọn điểm phần đó.</p>
          <ul className="mt-2 border-t border-ke">
            {scoring.map(({ name, points }, i) => (
              <li key={i} className="flex justify-between gap-4 border-b border-ke py-1.5">
                <span className="min-w-0 wrap-anywhere">{name}</span>
                <span className="shrink-0">{points} điểm</span>
              </li>
            ))}
          </ul>
        </Part>
      )}
    </div>
  );
}

const Text = ({ children }: { children: string }) => (
  <p className="tq-doc whitespace-pre-line wrap-anywhere">{children}</p>
);

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-xl">{title}</h2>
      {children}
    </section>
  );
}

function Data({ name, value }: { name: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="min-w-0 border-ke not-last:border-b sm:not-last:border-r sm:not-last:border-b-0">
      <div className="flex items-center justify-between bg-nen pl-4">
        <span className="text-muc-nhat">{name}</span>
        <IconButton
          icon={copied ? "check" : "copy"}
          label={copied ? "Đã chép" : `Chép phần ${name.toLowerCase()}`}
          onBlur={() => setCopied(false)}
          onClick={() =>
            void navigator.clipboard.writeText(value).then(
              () => setCopied(true),
              () => setCopied(false),
            )
          }
        />
      </div>
      <pre
        tabIndex={0}
        aria-label={`Ví dụ, phần ${name.toLowerCase()}`}
        className="font-ma overflow-x-auto px-4 py-3 text-[0.9375rem] leading-relaxed"
      >
        {value || " "}
      </pre>
    </div>
  );
}
