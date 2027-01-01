import type { LanguageCode } from "@thayquyt/contracts";

const STARTERS: Record<LanguageCode, string> = {
  cpp17: `#include <bits/stdc++.h>

using namespace std;

int main() {
    ios_base::sync_with_stdio(false);
    cin.tie(NULL);
    
    return 0;
}
`,
  python3: "",
  scratch3: "",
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

/** Ngôn ngữ mở đầu: cái đang có nháp, không thì cái đầu tiên bài cho phép. */
export function draftLanguage(
  { userId, problemId }: Omit<DraftKey, "language">,
  languages: LanguageCode[],
): LanguageCode {
  const written = languages.find((language) => {
    const key = { userId, problemId, language };
    return readDraft(key) !== STARTERS[language];
  });
  return written ?? languages[0] ?? "cpp17";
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

const CARRY = "mang-nhap";

/** Khách bấm Đăng nhập từ trang làm bài: nhớ để đưa nháp của bài này sang tài khoản. */
export function carryDrafts(problemId: string) {
  try {
    sessionStorage.setItem(CARRY, problemId);
  } catch {
    // Không nhớ được thì nháp vẫn nằm ở phần của khách.
  }
}

/** Chuyển nháp của khách sang người vừa đăng nhập, không ghi đè nháp họ đã có. */
export function adoptDrafts(userId: string, problemId: string) {
  try {
    if (sessionStorage.getItem(CARRY) !== problemId) return;
    sessionStorage.removeItem(CARRY);
    for (const language of Object.keys(STARTERS) as LanguageCode[]) {
      const [from, to] = [null, userId].map((id) => nameOf({ userId: id, problemId, language }));
      const draft = from ? localStorage.getItem(from) : null;
      if (!from || !to || draft === null || localStorage.getItem(to) !== null) continue;
      localStorage.setItem(to, draft);
      localStorage.removeItem(from);
    }
  } catch {
    // Trình duyệt chặn lưu thì không có nháp nào để chuyển.
  }
}
