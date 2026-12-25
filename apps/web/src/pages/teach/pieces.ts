import type { Block, BlockType, FileRef } from "@thayquyt/contracts";
import type { IconName } from "@thayquyt/ui";

export interface Piece {
  /** Khoá riêng của khối trong phiên soạn, không lưu lên máy chủ. */
  key: number;
  block: Block;
}

let nextKey = 0;
export const toPiece = (block: Block): Piece => ({ key: nextKey++, block });

export const PIECES: Record<BlockType, { name: string; icon: IconName; empty: () => Block }> = {
  paragraph: { name: "Đoạn văn", icon: "text", empty: () => ({ type: "paragraph", text: "" }) },
  heading: { name: "Tiêu đề nhỏ", icon: "heading", empty: () => ({ type: "heading", text: "" }) },
  code: {
    name: "Đoạn code",
    icon: "code",
    empty: () => ({ type: "code", language: "cpp", code: "" }),
  },
  image: {
    name: "Ảnh",
    icon: "image",
    empty: () => ({ type: "image", fileId: "", alt: "" }),
  },
  video: {
    name: "Video",
    icon: "play",
    empty: () => ({ type: "video", title: "", videoId: "" }),
  },
  link: {
    name: "Liên kết",
    icon: "link",
    empty: () => ({ type: "link", title: "", url: "https://" }),
  },
  file: {
    name: "Tệp tải về",
    icon: "file",
    empty: () => ({ type: "file", fileId: "", title: "" }),
  },
};
export const PIECE_TYPES = Object.keys(PIECES) as BlockType[];

/** Gắn tệp vừa tải lên vào khối, và gợi ý tên từ tên tệp. */
export function attach(block: Block, file: FileRef): Block {
  if (block.type === "image") return { ...block, fileId: file.id };
  if (block.type !== "file") return block;
  const title = block.title || file.name.replace(/\.[^.]+$/, "").slice(0, 150);
  return { ...block, fileId: file.id, title };
}

/** Nhấc phần tử ở `from` và đặt vào khe `slot`. Khe đếm theo danh sách trước khi nhấc. */
export function place<T>(list: T[], from: number, slot: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  if (item === undefined) return list;
  next.splice(slot > from ? slot - 1 : slot, 0, item);
  return next;
}
