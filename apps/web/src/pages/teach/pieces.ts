import type { Block, BlockType } from "@thayquyt/contracts";

export interface Piece {
  /** Khoá riêng của khối trong phiên soạn, không lưu lên máy chủ. */
  key: number;
  block: Block;
}

let nextKey = 0;
export const toPiece = (block: Block): Piece => ({ key: nextKey++, block });

export const PIECES: Record<BlockType, { name: string; mark: string; empty: () => Block }> = {
  paragraph: { name: "Đoạn văn", mark: "abc", empty: () => ({ type: "paragraph", text: "" }) },
  heading: { name: "Tiêu đề nhỏ", mark: "T", empty: () => ({ type: "heading", text: "" }) },
  code: {
    name: "Đoạn code",
    mark: "{ }",
    empty: () => ({ type: "code", language: "cpp", code: "" }),
  },
  video: {
    name: "Video",
    mark: "▷",
    empty: () => ({ type: "video", title: "", videoId: "" }),
  },
  link: {
    name: "Tài liệu",
    mark: "://",
    empty: () => ({ type: "link", title: "", url: "https://" }),
  },
};
export const PIECE_TYPES = Object.keys(PIECES) as BlockType[];

/** Nhấc phần tử ở `from` và đặt vào khe `slot`. Khe đếm theo danh sách trước khi nhấc. */
export function place<T>(list: T[], from: number, slot: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  if (item === undefined) return list;
  next.splice(slot > from ? slot - 1 : slot, 0, item);
  return next;
}
