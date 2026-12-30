import type { SubjectIcon as Name } from "@thayquyt/contracts";
import { Icon, type IconName } from "@thayquyt/ui";

/** Tranh màu trong `public/mon`, do chủ dự án cung cấp. */
const PICTURES = {
  code: "tin-hoc",
  sigma: "toan",
  book: "ngu-van",
  chat: "tieng-anh",
  leaf: "khoa-hoc-tu-nhien",
  drum: "lich-su",
  globe: "dia-li",
  flask: "hoa-hoc",
  tools: "cong-nghe",
  atom: "vat-li",
  people: "giao-duc-cong-dan",
} as const satisfies Partial<Record<Name, string>>;
type Drawn = keyof typeof PICTURES;
/** Hình chưa có tranh thì là nét trắng trên ô màu của môn, nên phải nằm trong vùng có `data-mau`. */
const LINES: Record<Exclude<Name, Drawn>, IconName> = {
  pen: "pen",
  image: "image",
};
const isDrawn = (name: Name): name is Drawn => name in PICTURES;

export function SubjectIcon({ name, size = 56 }: { name: Name; size?: number }) {
  if (isDrawn(name)) {
    return (
      <img
        src={`/mon/${PICTURES[name]}.webp`}
        alt=""
        width={size}
        height={size}
        className="flex-none"
      />
    );
  }
  return (
    <span aria-hidden="true" className="tq-hinh-mon" style={{ width: size, height: size }}>
      <Icon name={LINES[name]} />
    </span>
  );
}
