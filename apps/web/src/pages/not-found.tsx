import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <section className="py-16">
      <h1 className="text-4xl">Không có trang này</h1>
      <p className="mt-4 mb-6 max-w-prose">
        Đường dẫn có thể bị gõ thiếu, hoặc trang đã được chuyển đi.
      </p>
      <Link to="/">Về trang chủ</Link>
    </section>
  );
}
