import {
  FILE_TYPES,
  fileExtension,
  fileProblem,
  type FilePurpose,
  type FileRef,
  fileResponseSchema,
} from "@thayquyt/contracts";
import { ApiRequestError } from "./api.ts";
import { authorized } from "./session.ts";

const MAX_SIDE = 1600;

const unusable = (message: string) => new ApiRequestError("BAD_FILE", message);

/**
 * Vẽ lại ảnh cho nhẹ. Việc này cũng bỏ luôn thông tin máy ảnh ghi kèm, trong đó có thể có
 * toạ độ nơi chụp. GIF giữ nguyên vì vẽ lại sẽ mất chuyển động.
 */
async function redraw(file: File): Promise<File> {
  const picture = await createImageBitmap(file).catch(() => null);
  if (!picture) throw unusable("Ảnh này không mở được. Chọn ảnh khác giúp.");
  const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  canvas.getContext("2d")?.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.88));
  if (!blob) throw unusable("Ảnh này không mở được. Chọn ảnh khác giúp.");
  // Trình duyệt không ghi được WebP thì tự trả về PNG.
  const extension = blob.type === "image/webp" ? "webp" : "png";
  return new File([blob], file.name.replace(/\.[^.]*$/, `.${extension}`), { type: blob.type });
}

/** Tải một tệp lên kho. Lỗi có câu chữ đọc được ngay. */
export async function uploadFile(purpose: FilePurpose, picked: File): Promise<FileRef> {
  const extension = fileExtension(picked.name);
  // Ảnh chụp bằng điện thoại thường quá nặng, nên thu nhỏ rồi mới xét dung lượng.
  const wrongKind = fileProblem(purpose, picked.name, 1);
  if (wrongKind || !extension) throw unusable(wrongKind ?? "Không nhận loại tệp này");
  const isPhoto = FILE_TYPES[extension].startsWith("image/") && extension !== "gif";
  const file = isPhoto && picked.size > 0 ? await redraw(picked) : picked;
  const wrong = fileProblem(purpose, file.name, file.size);
  if (wrong) throw unusable(wrong);
  const query = new URLSearchParams({ purpose, name: file.name.slice(-200) });
  const options = { method: "POST", body: file } as const;
  return (await authorized(`/uploads?${query}`, fileResponseSchema, options)).data;
}

export function fileSize(bytes: number): string {
  const kb = bytes / 1024;
  const [value, unit] = kb < 1000 ? [Math.max(1, Math.round(kb)), "KB"] : [kb / 1024, "MB"];
  return `${value.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} ${unit}`;
}
