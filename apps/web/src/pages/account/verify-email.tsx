import { Button } from "@thayquyt/ui";
import { useState } from "react";
import { Link, useLocation } from "react-router";
import { api, ApiRequestError } from "../../lib/api.ts";
import { restoreSession, useSession } from "../../lib/session.ts";
import { AccountPage, FormFailure, tokenFromHash } from "./parts.tsx";

/** Phải bấm nút mới xác nhận, vì nhiều hộp thư tự mở trước liên kết để quét. */
export function VerifyEmailPage() {
  const token = tokenFromHash(useLocation().hash);
  const signedIn = useSession().status === "user";
  const [state, setState] = useState<"idle" | "pending" | "done" | "expired">("idle");
  const [failure, setFailure] = useState("");

  async function confirm() {
    setState("pending");
    setFailure("");
    try {
      await api.verifyEmail({ token });
      if (signedIn) await restoreSession();
      setState("done");
    } catch (error) {
      if (error instanceof ApiRequestError && error.code !== "RATE_LIMITED") setState("expired");
      else {
        setState("idle");
        setFailure("Chưa gửi được. Kiểm tra mạng rồi thử lại.");
      }
    }
  }

  if (state === "done") {
    return (
      <AccountPage title="Email đã xác nhận">
        <p>Từ giờ thông báo của lớp sẽ được gửi thêm vào hộp thư này. Tắt lúc nào cũng được.</p>
        <p className="mt-6">
          <Link to="/ho-so">Mở hồ sơ</Link>
        </p>
      </AccountPage>
    );
  }
  if (!token || state === "expired") {
    return (
      <AccountPage title="Liên kết không dùng được">
        <p>Liên kết đã hết hạn, đã được dùng, hoặc bị chép thiếu.</p>
        <p className="mt-6">
          <Link to="/ho-so">Gửi lại từ trang hồ sơ</Link>
        </p>
      </AccountPage>
    );
  }
  return (
    <AccountPage title="Xác nhận email" intro="Bấm nút để xác nhận đây là email của bạn.">
      {failure && <FormFailure>{failure}</FormFailure>}
      <Button disabled={state === "pending"} onClick={() => void confirm()}>
        {state === "pending" ? "Đang xác nhận" : "Xác nhận email"}
      </Button>
    </AccountPage>
  );
}
