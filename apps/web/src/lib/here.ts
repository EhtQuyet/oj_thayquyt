import { CODING_SUBJECT, type Subject } from "@thayquyt/contracts";
import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";
import { useLocation } from "react-router";
import { CODING_HOME, readSubject, subjectBySlug } from "./subjects.ts";

/** Một môn được nhớ trên máy này. Trình duyệt chặn lưu thì chỉ nhớ tới lúc đóng trang. */
function remembered(name: string) {
  const read = () => {
    try {
      return localStorage.getItem(name);
    } catch {
      return null;
    }
  };
  let current = read();
  const listeners = new Set<() => void>();
  const set = (subject: Subject | null) => {
    if (subject === current) return;
    current = subject;
    try {
      if (subject) localStorage.setItem(name, subject);
      else localStorage.removeItem(name);
    } catch {
      // Vẫn nhớ trong bộ nhớ của trang.
    }
    for (const notify of listeners) notify();
  };
  // Môn đã nhớ có thể vừa bị ẩn hoặc xoá, nên đọc ra lúc nào kiểm tra lúc đó.
  const use = () =>
    readSubject(
      useSyncExternalStore(
        (notify) => {
          listeners.add(notify);
          return () => void listeners.delete(notify);
        },
        () => current,
      ),
    );
  return { use, set };
}

/** Môn học sinh đang học. */
const learning = remembered("mon-dang-hoc");
/** Môn thầy cô đang soạn; null là mọi môn. */
const teaching = remembered("mon-dang-soan");
export const useTeachingSubject = teaching.use;
export const setTeachingSubject = teaching.set;

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);
/** Nơi đứng ngoài mọi môn: đầu trang không có menu. */
const OUTSIDE = ["/", "/khoa-hoc", "/dang-nhap", "/dang-ky"];

export const subjectOfPath = (path: string): Subject | null =>
  under(path, CODING_HOME)
    ? CODING_SUBJECT
    : (subjectBySlug(path.split("/")[1] ?? "")?.subject ?? null);

/** Trang chung như lớp học, hồ sơ thì giữ môn vừa vào. */
export function useCurrentSubject(path: string): Subject | null {
  const last = learning.use();
  const own = subjectOfPath(path);
  useEffect(() => {
    if (own) learning.set(own);
  }, [own]);
  return own ?? (OUTSIDE.includes(path) ? null : last);
}

let menu: { path: string; item: string } | null = null;
const menuListeners = new Set<() => void>();
const setMenu = (next: typeof menu) => {
  menu = next;
  for (const notify of menuListeners) notify();
};

/** Trang không nằm dưới đường dẫn của mục nào, như phòng làm bài, cho biết mình thuộc mục nào. */
export function useMenuHere(item: string | null) {
  const { pathname: path } = useLocation();
  useLayoutEffect(() => {
    if (!item) return;
    setMenu({ path, item });
    return () => setMenu(null);
  }, [path, item]);
}

/** Đường dẫn dùng để tìm mục đang mở trên menu. */
export function useMenuPath(): string {
  const { pathname } = useLocation();
  const here = useSyncExternalStore(
    (notify) => {
      menuListeners.add(notify);
      return () => void menuListeners.delete(notify);
    },
    () => menu,
  );
  return here?.path === pathname ? here.item : pathname;
}

/** Trang của một khoá hay bài làm cho biết mình thuộc môn nào, để menu đổi theo. */
export function useSubjectHere(subject: Subject | null | undefined) {
  useEffect(() => {
    if (subject) learning.set(subject);
  }, [subject]);
}
