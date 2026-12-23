import type { LanguageCode } from "@thayquyt/contracts";

const STARTERS: Record<LanguageCode, string> = {
  cpp17: `#include <iostream>
using namespace std;

int main() {
    
    return 0;
}
`,
  python3: "",
};

export interface DraftKey {
  /** null là khách. Tách theo người vì máy trường nhiều em dùng chung. */
  userId: string | null;
  problemId: string;
  language: LanguageCode;
}
const nameOf = ({ userId, problemId, language }: DraftKey) =>
  `nhap:${userId ?? "khach"}:${problemId}:${language}`;

/** Bản nháp đang giữ trên máy này, hoặc mẫu mở đầu của ngôn ngữ. */
export function readDraft(key: DraftKey): string {
  try {
    return localStorage.getItem(nameOf(key)) ?? STARTERS[key.language];
  } catch {
    return STARTERS[key.language];
  }
}

/** Trả về false khi trình duyệt không cho lưu, để trang nói thật với học sinh. */
export function saveDraft(key: DraftKey, code: string): boolean {
  try {
    if (code === STARTERS[key.language]) localStorage.removeItem(nameOf(key));
    else localStorage.setItem(nameOf(key), code);
    return true;
  } catch {
    return false;
  }
}

export const starter = (language: LanguageCode) => STARTERS[language];
