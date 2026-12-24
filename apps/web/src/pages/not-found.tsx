import { Link } from "react-router";
import { NotHere } from "../not-here.tsx";

export function NotFoundPage() {
  return (
    <NotHere title="Không có trang này">
      Đường dẫn có thể bị gõ thiếu, hoặc trang đã được chuyển đi. <Link to="/">Về trang chủ</Link>
    </NotHere>
  );
}
