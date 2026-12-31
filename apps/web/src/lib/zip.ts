/** Đọc và ghi tệp ZIP ngay trên trình duyệt, đủ cho các tệp chữ nhỏ. */

const MAX_ENTRIES = 3000;
/** Bung ra quá mức này thì dừng, để một tệp nén ác ý không làm treo trình duyệt. */
const MAX_UNPACKED = 20 * 1024 * 1024;

export class ZipError extends Error {}
export interface ZipEntry {
  path: string;
  bytes: Uint8Array;
}

function decodeName(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("latin1").decode(bytes);
  }
}

async function inflate(packed: Uint8Array<ArrayBuffer>, size: number): Promise<Uint8Array> {
  const stream = new Response(packed).body?.pipeThrough(new DecompressionStream("deflate-raw"));
  const out = new Uint8Array(size);
  let at = 0;
  const reader = stream?.getReader();
  for (;;) {
    const step = await reader?.read();
    if (!step || step.done) break;
    // Mục lục khai dung lượng nhỏ hơn thật là dấu hiệu tệp hỏng hoặc cố ý.
    if (at + step.value.length > size) {
      await reader?.cancel();
      throw new ZipError("Tệp zip bị hỏng");
    }
    out.set(step.value, at);
    at += step.value.length;
  }
  return out;
}

/** `only` chọn tệp cần mở; tệp khác được bỏ qua và không bung ra. */
export async function readZip(
  file: ArrayBuffer,
  only: (path: string) => boolean = () => true,
): Promise<ZipEntry[]> {
  const bytes = new Uint8Array(file);
  const view = new DataView(file);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new ZipError("Tệp này không phải tệp zip");
  const count = view.getUint16(end + 10, true);
  if (count > MAX_ENTRIES) throw new ZipError(`Tệp zip có quá ${MAX_ENTRIES} tệp bên trong`);
  const entries: ZipEntry[] = [];
  let at = view.getUint32(end + 16, true);
  let total = 0;
  try {
    for (let i = 0; i < count; i++) {
      if (view.getUint32(at, true) !== 0x02014b50) throw new ZipError("Tệp zip bị hỏng");
      const flags = view.getUint16(at + 8, true);
      const method = view.getUint16(at + 10, true);
      const packedSize = view.getUint32(at + 20, true);
      const size = view.getUint32(at + 24, true);
      const nameLength = view.getUint16(at + 28, true);
      const local = view.getUint32(at + 42, true);
      const path = decodeName(bytes.subarray(at + 46, at + 46 + nameLength)).replaceAll("\\", "/");
      at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
      if (path.endsWith("/") || !only(path)) continue;
      if (flags & 1) throw new ZipError("Tệp zip có mật khẩu. Nén lại không đặt mật khẩu giúp.");
      if (method !== 0 && method !== 8) {
        throw new ZipError("Tệp zip dùng kiểu nén lạ. Nén lại bằng Windows giúp.");
      }
      total += size;
      if (total > MAX_UNPACKED) throw new ZipError("Bung tệp zip ra quá 20 MB");
      const start =
        local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const packed = bytes.slice(start, start + packedSize);
      entries.push({ path, bytes: method === 0 ? packed : await inflate(packed, size) });
    }
  } catch (error) {
    // Con số trong mục lục trỏ ra ngoài tệp, hoặc dữ liệu nén không đọc được.
    throw error instanceof ZipError ? error : new ZipError("Tệp zip bị hỏng");
  }
  return entries;
}

function crc32(bytes: Uint8Array): number {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}

/** Gói các tệp, không nén. `text` là chữ, hoặc ruột của một tệp ảnh. */
export function writeZip(files: { path: string; text: string | Uint8Array<ArrayBuffer> }[]): Blob {
  const encode = new TextEncoder();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const index: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;
  for (const { path, text } of files) {
    const name = encode.encode(path);
    const body = typeof text === "string" ? encode.encode(text) : text;
    // Phần chung của đầu tệp và mục lục: phiên bản, cờ tên UTF-8, không nén, ngày 1/1/1980.
    const shared = new DataView(new ArrayBuffer(26));
    shared.setUint16(0, 20, true);
    shared.setUint16(2, 0x0800, true);
    shared.setUint16(8, 0x0021, true);
    shared.setUint32(10, crc32(body), true);
    shared.setUint32(14, body.length, true);
    shared.setUint32(18, body.length, true);
    shared.setUint16(22, name.length, true);
    const common = new Uint8Array(shared.buffer);
    const head = new Uint8Array(30);
    head.set([0x50, 0x4b, 3, 4]);
    head.set(common, 4);
    const entry = new Uint8Array(46);
    entry.set([0x50, 0x4b, 1, 2, 20, 0]);
    entry.set(common, 6);
    new DataView(entry.buffer).setUint32(42, offset, true);
    parts.push(head, name, body);
    index.push(entry, name);
    offset += head.length + name.length + body.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(
    12,
    index.reduce((sum, part) => sum + part.length, 0),
    true,
  );
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...index, new Uint8Array(end.buffer)], { type: "application/zip" });
}
