import { type LibraryEntry, type LibraryType } from "@thayquyt/contracts";
import { Button, TextField } from "@thayquyt/ui";
import { useEffect, useState } from "react";
import { classDesk } from "../../../lib/classes.ts";

const TYPING_MS = 300;

export const PICK_LABELS: Record<LibraryType, { label: string; empty: string }> = {
  problem: { label: "Tìm bài code", empty: "Không có bài code nào khớp mà chưa thêm." },
  scratch: { label: "Tìm dự án Scratch", empty: "Không có dự án nào khớp mà chưa thêm." },
  quiz: {
    label: "Tìm bộ trắc nghiệm của bạn",
    empty: "Không có bộ nào khớp. Bộ câu hỏi cần có ít nhất một câu.",
  },
  journey: {
    label: "Tìm chặng hành trình",
    empty: "Không có chặng nào khớp. Chặng phải đủ ải và đủ câu hỏi thì mới giao được.",
  },
};

/** Tìm trong kho rồi bấm để thêm. Nằm trong form đang soạn nên không phải là một form riêng. */
export function LibraryPicker({
  type,
  label,
  empty,
  taken = [],
  onPick,
}: {
  type: LibraryType;
  label: string;
  /** Nói khi kho không có gì khớp. */
  empty: string;
  /** Bài đã thêm rồi thì không thêm lần nữa. */
  taken?: string[];
  onPick: (entry: LibraryEntry) => void;
}) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<LibraryEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let left = false;
    const timer = setTimeout(
      () =>
        classDesk.library(type, query.trim()).then(
          (list) => {
            if (left) return;
            setFound(list);
            setFailed(false);
          },
          () => {
            if (!left) setFailed(true);
          },
        ),
      query ? TYPING_MS : 0,
    );
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [type, query]);

  const shown = found?.filter((e) => !taken.includes(e.id)) ?? [];
  return (
    <div className="grid gap-2">
      <TextField
        name={`tim-${type}`}
        label={label}
        placeholder="Gõ vài chữ trong tên bài"
        autoComplete="off"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.preventDefault();
        }}
      />
      {failed && <p className="text-but-do">Chưa tìm được. Kiểm tra mạng rồi gõ lại.</p>}
      <ul
        aria-label="Bài tìm được"
        className="max-h-80 overflow-y-auto border-y border-ke empty:hidden"
      >
        {shown.map((entry) => (
          <li
            key={entry.id}
            className="flex items-center justify-between gap-4 border-b border-ke py-1 last:border-b-0"
          >
            <span className="min-w-0 wrap-anywhere">{entry.title}</span>
            <Button
              icon="plus"
              variant="secondary"
              aria-label={`Thêm ${entry.title}`}
              onClick={() => onPick(entry)}
            >
              Thêm
            </Button>
          </li>
        ))}
      </ul>
      {found !== null && shown.length === 0 && !failed && <p>{empty}</p>}
    </div>
  );
}
