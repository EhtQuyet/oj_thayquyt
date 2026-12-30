import type { Database } from "./client.ts";
import { educationLevels, roles } from "./schema.ts";

/** Dữ liệu gốc, chạy lại nhiều lần không tạo bản trùng. Không chứa thông tin cá nhân. */
export async function seed(db: Database): Promise<void> {
  await db
    .insert(educationLevels)
    .values([
      { code: "tieu-hoc", name: "Tiểu học", sortOrder: 1 },
      { code: "thcs", name: "THCS", sortOrder: 2 },
      { code: "thpt", name: "THPT", sortOrder: 3 },
    ])
    .onConflictDoNothing({ target: educationLevels.code });

  // Các môn nằm trong migration 0029 và 0031: quản trị xoá môn nào thì seed không được tạo lại.

  // Ma trận quyền chi tiết chưa có trong docs nên chưa seed permissions.
  await db
    .insert(roles)
    .values([
      { code: "student", name: "Học sinh" },
      { code: "teacher", name: "Giáo viên" },
      { code: "content_editor", name: "Biên tập nội dung" },
      { code: "exam_manager", name: "Quản lý kỳ thi" },
      { code: "support", name: "Hỗ trợ" },
      { code: "admin", name: "Quản trị" },
    ])
    .onConflictDoNothing({ target: roles.code });
}
