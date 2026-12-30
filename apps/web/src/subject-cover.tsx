import type { SubjectInfo } from "@thayquyt/contracts";
import { useState } from "react";
import { SubjectIcon } from "./subject-icon.tsx";

/** Bìa của một môn, khuôn 16:9: ảnh quản trị tải lên, không có thì màu và hình riêng của môn. */
export function SubjectCover({
  info: { cover, color, icon, mark },
}: {
  info: Pick<SubjectInfo, "cover" | "color" | "icon" | "mark">;
}) {
  // Link ảnh có hạn: mở trang quá lâu thì quay về bìa mặc định.
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <div aria-hidden="true" className="tq-bia-mon" data-mau={color}>
      {cover && cover !== broken ? (
        <img src={cover} alt="" width="1200" height="675" onError={() => setBroken(cover)} />
      ) : (
        <>
          <SubjectIcon name={icon} size={128} />
          {mark && <span>{mark}</span>}
        </>
      )}
    </div>
  );
}
