import type { FileExtension } from "@thayquyt/contracts";

const MAX_ENTRIES = 2000;
const MAX_UNPACKED = 200 * 1024 * 1024;

/** Tên và tổng dung lượng khai báo trong mục lục của tệp ZIP. Không giải nén gì cả. */
export function readZip(file: Buffer): { names: string[]; unpacked: number } | null {
  // Bản ghi cuối dài 22 byte, theo sau là ghi chú tối đa 65535 byte.
  const end = file.lastIndexOf(Buffer.from("PK\x05\x06", "latin1"));
  if (end === -1 || end + 22 > file.length || end < file.length - 22 - 0xffff) return null;
  const count = file.readUInt16LE(end + 10);
  let at = file.readUInt32LE(end + 16);
  const names: string[] = [];
  let unpacked = 0;
  for (let i = 0; i < count; i++) {
    if (at + 46 > end || file.readUInt32LE(at) !== 0x02014b50) return null;
    const nameLength = file.readUInt16LE(at + 28);
    unpacked += file.readUInt32LE(at + 24);
    names.push(file.toString("utf8", at + 46, at + 46 + nameLength));
    at += 46 + nameLength + file.readUInt16LE(at + 30) + file.readUInt16LE(at + 32);
  }
  return { names, unpacked };
}

const starts = (file: Buffer, magic: string, at = 0) =>
  file.toString("latin1", at, at + magic.length) === magic;
/** Tệp phải có trong gói thì mới đúng là loại đó. */
const ZIP_PARTS: Partial<Record<FileExtension, string>> = {
  docx: "word/document.xml",
  pptx: "ppt/presentation.xml",
  xlsx: "xl/workbook.xml",
  sb3: "project.json",
};

/** Ruột tệp có đúng với đuôi tệp không. Không tin Content-Type mà trình duyệt gửi. */
export function matchesType(extension: FileExtension, file: Buffer): boolean {
  switch (extension) {
    case "png":
      return starts(file, "\x89PNG\r\n\x1a\n");
    case "jpg":
    case "jpeg":
      return starts(file, "\xff\xd8\xff");
    case "gif":
      return starts(file, "GIF87a") || starts(file, "GIF89a");
    case "webp":
      return starts(file, "RIFF") && starts(file, "WEBP", 8);
    case "pdf":
      return starts(file, "%PDF-");
    default: {
      if (!starts(file, "PK\x03\x04")) return false;
      const zip = readZip(file);
      return (
        zip !== null &&
        zip.names.length <= MAX_ENTRIES &&
        zip.unpacked <= MAX_UNPACKED &&
        zip.names.includes(ZIP_PARTS[extension] as string) &&
        // Macro giấu trong tệp Office mang đuôi thường.
        !zip.names.some((name) => /vbaProject\.bin$/i.test(name))
      );
    }
  }
}
