import { z } from "zod";
import { bugColorSchema } from "./bugs.ts";
import { imageLinkSchema } from "./files.ts";

export const roleCodeSchema = z.enum([
  "student",
  "teacher",
  "content_editor",
  "exam_manager",
  "support",
  "admin",
]);
export type RoleCode = z.infer<typeof roleCodeSchema>;

const email = z.string().trim().max(254).pipe(z.email("Email chưa đúng dạng, ví dụ ten@truong.vn"));
/** Email, hoặc tên tài khoản do thầy cô cấp. Tên tài khoản không bao giờ có @. */
export const loginNameSchema = z
  .string()
  .trim()
  .min(1, "Nhập email hoặc tên tài khoản")
  .max(254)
  .refine((v) => !v.includes("@") || z.email().safeParse(v).success, {
    message: "Email chưa đúng dạng, ví dụ ten@truong.vn",
  });
const password = z
  .string()
  .min(8, "Mật khẩu cần ít nhất 8 ký tự")
  .max(128, "Mật khẩu dài tối đa 128 ký tự");
export const displayNameSchema = z
  .string()
  .trim()
  .min(2, "Tên cần ít nhất 2 ký tự")
  .max(50, "Tên dài tối đa 50 ký tự");
const displayName = displayNameSchema;
const token = z.string().min(20).max(200);
const levelCode = z.string().min(1, "Chọn cấp học").max(30);

export const registerInputSchema = z.object({
  email,
  password,
  displayName,
  educationLevel: levelCode,
});
export type RegisterInput = z.infer<typeof registerInputSchema>;

/** Đăng nhập không kiểm tra độ dài mật khẩu, để không tiết lộ quy tắc và không khoá tài khoản cũ. */
export const loginInputSchema = z.object({
  /** Nhận cả tên tài khoản do thầy cô cấp. */
  email: loginNameSchema,
  password: z.string().min(1, "Nhập mật khẩu").max(128, "Mật khẩu dài tối đa 128 ký tự"),
});
export type LoginInput = z.infer<typeof loginInputSchema>;

/** Trang mà Google đưa người dùng về. Phải khai đúng địa chỉ này trong Google Cloud. */
export const GOOGLE_RETURN_PATH = "/dang-nhap/google";
export const googleLoginInputSchema = z.object({
  code: z.string().min(1).max(2000),
  codeVerifier: z.string().min(43).max(128),
});
export type GoogleLoginInput = z.infer<typeof googleLoginInputSchema>;
/** Các cách đăng nhập ngoài mật khẩu đang bật. */
export const signInOptionsResponseSchema = z.object({
  data: z.object({ googleClientId: z.string().nullable() }),
});

export const emailInputSchema = z.object({ email });
export const verifyEmailInputSchema = z.object({ token });
export const resetPasswordInputSchema = z.object({ token, password });
/** Đang dùng mật khẩu tạm thì vừa gõ nó để đăng nhập, nên không phải gõ lại. */
export const changePasswordInputSchema = z.object({
  currentPassword: z.string().max(128, "Mật khẩu dài tối đa 128 ký tự").optional(),
  password,
});
export type ChangePasswordInput = z.infer<typeof changePasswordInputSchema>;

/** Chuỗi rỗng nghĩa là xoá giá trị. */
const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((v) => v || null)
    .nullable();

export const updateMeInputSchema = z
  .object({
    displayName,
    /** Tệp vừa tải lên với mục đích `avatar`; null là bỏ ảnh. */
    avatarId: z.uuid().nullable(),
    emailNotices: z.boolean(),
    publicNickname: optionalText(30, "Biệt danh dài tối đa 30 ký tự"),
    /** Có tên trên bảng xếp hạng hay không. Mặc định là có. */
    showOnLeaderboard: z.boolean(),
    bugColor: bugColorSchema,
    learningGoal: optionalText(300, "Mục tiêu dài tối đa 300 ký tự"),
    educationLevel: levelCode,
    grade: z.number().int().min(1, "Lớp từ 1 tới 12").max(12, "Lớp từ 1 tới 12").nullable(),
  })
  .partial();
export type UpdateMeInput = z.input<typeof updateMeInputSchema>;

export const meSchema = z.object({
  id: z.uuid(),
  /** null: tài khoản thầy cô cấp, đăng nhập bằng `username`. */
  email: z.string().nullable(),
  username: z.string().nullable().default(null),
  mustChangePassword: z.boolean().default(false),
  emailVerified: z.boolean(),
  /** Có gửi thông báo của lớp qua email không. Chỉ gửi khi email đã xác nhận. */
  emailNotices: z.boolean(),
  displayName: z.string(),
  avatar: imageLinkSchema,
  roles: z.array(roleCodeSchema),
  student: z
    .object({
      educationLevel: z.object({ code: z.string(), name: z.string() }),
      grade: z.number().int().nullable(),
      publicNickname: z.string().nullable(),
      showOnLeaderboard: z.boolean(),
      bugColor: bugColorSchema,
      learningGoal: z.string().nullable(),
    })
    .nullable(),
});
export type Me = z.infer<typeof meSchema>;
/** Thứ người này gõ để đăng nhập. */
export const loginNameOf = ({
  email,
  username,
}: {
  email: string | null;
  username: string | null;
}) => email ?? username ?? "";
export const meResponseSchema = z.object({ data: meSchema });

export const sessionResponseSchema = z.object({
  data: z.object({
    accessToken: z.string(),
    user: meSchema,
    /** Đăng nhập Google vừa tạo tài khoản mới. */
    created: z.boolean().optional(),
  }),
});
export const acceptedResponseSchema = z.object({ data: z.object({ status: z.string() }) });

/** Mỗi phần tử của error.details khi code là VALIDATION_ERROR. */
export const fieldIssueSchema = z.object({ path: z.string(), message: z.string() });
