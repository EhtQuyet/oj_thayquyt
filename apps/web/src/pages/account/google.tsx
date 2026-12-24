import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ApiRequestError } from "../../lib/api.ts";
import { takeGoogleReply } from "../../lib/google.ts";
import { loginWithGoogle } from "../../lib/session.ts";
import { AccountPage, FormFailure } from "./parts.tsx";

/** Google đưa người dùng về đây kèm mã dùng một lần. */
export function GoogleReturnPage() {
  const { search } = useLocation();
  const navigate = useNavigate();
  const [failure, setFailure] = useState("");
  const started = useRef(false);

  useEffect(() => {
    // Mã chỉ đổi được một lần, nên effect chạy lại cũng không gửi lần hai.
    if (started.current) return;
    started.current = true;
    async function enter() {
      if (new URLSearchParams(search).get("error") === "access_denied") {
        setFailure("Bạn đã dừng giữa chừng nên chưa đăng nhập.");
        return;
      }
      const reply = takeGoogleReply(search);
      if (!reply) {
        setFailure("Lượt đăng nhập này không còn dùng được. Bấm lại nút Google nhé.");
        return;
      }
      const { from, ...input } = reply;
      try {
        const created = await loginWithGoogle(input);
        void navigate(created ? "/ho-so" : (from ?? "/hoc"), {
          replace: true,
          state: created ? { justCreated: true } : undefined,
        });
      } catch (error) {
        setFailure(
          error instanceof ApiRequestError
            ? error.message
            : "Chưa kết nối được máy chủ. Kiểm tra mạng rồi thử lại.",
        );
      }
    }
    void enter();
  }, [search, navigate]);

  return (
    <AccountPage title={failure ? "Chưa vào được" : "Đang vào ThayQuyt"}>
      {failure ? (
        <>
          <FormFailure>{failure}</FormFailure>
          <p className="mt-6">
            <Link to="/dang-nhap">Về trang đăng nhập</Link>
          </p>
        </>
      ) : (
        <p role="status">Đang nhận thông tin từ Google.</p>
      )}
    </AccountPage>
  );
}
