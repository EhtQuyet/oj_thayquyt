import { CODING_SUBJECT } from "@thayquyt/contracts";
import { MenuIcon, type MenuIconName } from "@thayquyt/ui";
import { openSubjects } from "./lib/subjects.ts";

type Line = [icon: MenuIconName, lead: string, rest: string];
const CODING: Line[] = [
  ["code", "Chấm code tự động", "cho C++, Python và Scratch"],
  ["trophy", "Contest", "có bảng điểm xem trực tiếp"],
];

/** Dòng giới thiệu chạy ngang ở đầu trang chọn môn, chỗ các trang khác đặt menu. */
export function IntroTicker() {
  const subjects = openSubjects();
  const lines: Line[] = [
    ["home", "Miễn phí", "học và luyện tập cho mọi học sinh"],
    ["books", `${subjects.length} môn đang mở:`, subjects.map((s) => s.name).join(", ")],
    ...(subjects.some((s) => s.subject === CODING_SUBJECT) ? CODING : []),
    ["quiz", "Trắc nghiệm", "làm xong biết kết quả ngay"],
    ["file", "Tài liệu", "xem luôn trên trang, không cần tải về"],
  ];
  const list = (
    <ul>
      {lines.map(([icon, lead, rest]) => (
        <li key={lead}>
          <MenuIcon name={icon} size={22} />
          <span>
            <strong>{lead}</strong> {rest}
          </span>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="tq-chu-chay">
      <div>
        <div>
          {list}
          {/* Bản thứ hai nối đuôi để dòng chữ chạy liền mạch. */}
          <div aria-hidden="true">{list}</div>
        </div>
      </div>
    </div>
  );
}
