import { MAX_SCRATCH_BYTES } from "@thayquyt/contracts";
import { packProject, projectProblem, ScratchError } from "@thayquyt/scratch";
import { readZip, ZipError } from "./zip.ts";

/** Tệp chỉ mở trên máy của em nên cho nặng hơn tệp phải tải lên. */
const MAX_FILE = 50 * 1024 * 1024;

/**
 * Lấy phần khối lệnh trong tệp .sb3. Hình và âm thanh ở lại trên máy. Ném ScratchError với câu đọc được
 * ngay khi tệp không dùng được.
 */
export async function readScratchFile(file: File): Promise<string> {
  if (!/\.sb3$/i.test(file.name)) throw new ScratchError("Chọn tệp có đuôi .sb3 giúp nhé.");
  if (file.size > MAX_FILE) throw new ScratchError("Tệp nặng tối đa 50 MB.");
  const entries = await readZip(await file.arrayBuffer(), (path) => path === "project.json").catch(
    (error: unknown) => {
      if (error instanceof ZipError) return [];
      throw error;
    },
  );
  const [project] = entries;
  if (!project) {
    throw new ScratchError(
      "Tệp này không phải dự án Scratch 3. Lưu lại từ Scratch rồi chọn tệp mới.",
    );
  }
  const source = packProject(new TextDecoder().decode(project.bytes));
  const problem = projectProblem(source);
  if (problem) throw new ScratchError(problem);
  if (new TextEncoder().encode(source).length > MAX_SCRATCH_BYTES) {
    throw new ScratchError(
      "Dự án có quá nhiều khối lệnh hoặc danh sách quá dài. Xoá bớt dữ liệu trong danh sách rồi lưu lại.",
    );
  }
  return source;
}
