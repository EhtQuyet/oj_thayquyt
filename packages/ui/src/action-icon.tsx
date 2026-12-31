import { Icon, type IconName } from "./icon.tsx";
import { ICONS, MenuIcon, type MenuIconName } from "./menu-icon.tsx";

/** Tên trong hai bộ trùng nhau mà nghĩa khác nhau: "chat" bên nét mảnh là bình luận, bên hình là bot. */
export type ActionIconName = IconName | Exclude<MenuIconName, "chat">;

const hasPicture = (name: ActionIconName): name is Exclude<MenuIconName, "chat"> =>
  name !== "chat" && name in ICONS;

/**
 * Hình của một việc hay một loại nội dung, giống hệt hình ở menu; chưa có hình thì dùng nét mảnh.
 * Đặt trên nền xanh đậm hoặc cần đổi màu theo chữ (đóng hộp thoại, mũi tên mở) thì dùng thẳng `Icon`.
 */
export function ActionIcon({ name, size = 20 }: { name: ActionIconName; size?: number }) {
  return hasPicture(name) ? <MenuIcon name={name} size={size} /> : <Icon name={name} />;
}
