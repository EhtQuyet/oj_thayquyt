import { CODING_SUBJECT, type Subject } from "@thayquyt/contracts";
import { Icon, MenuIcon } from "@thayquyt/ui";
import { useLocation, useNavigate } from "react-router";
import { deskSubject, isCodingDesk } from "./desk-nav.tsx";
import { setTeachingSubject, useTeachingSubject } from "./lib/here.ts";
import { openSubjects, subjectLook, subjectName } from "./lib/subjects.ts";
import { usePopover } from "./lib/use-popover.ts";
import { SubjectIcon } from "./subject-icon.tsx";

function Face({ subject }: { subject: Subject | null }) {
  if (!subject) {
    return (
      <span className="grid size-8 flex-none place-items-center">
        <MenuIcon name="books" size={28} />
      </span>
    );
  }
  const { icon, color } = subjectLook(subject);
  return (
    <span data-mau={color} className="flex-none">
      <SubjectIcon name={icon} size={32} />
    </span>
  );
}

/** Môn thầy cô đang soạn, đứng cạnh logo. Chọn môn nào thì các danh sách chỉ còn nội dung môn đó. */
export function SubjectSwitch() {
  const { open, setOpen, box, button } = usePopover();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const subject = deskSubject(pathname, useTeachingSubject());
  const label = (code: Subject | null) => (code ? subjectName(code) : "Mọi môn");

  function pick(next: Subject | null) {
    setTeachingSubject(next);
    setOpen(false);
    button.current?.focus();
    // Đang ở mục chỉ Tin học có mà sang môn khác thì về kệ khoá học.
    if (next && next !== CODING_SUBJECT && isCodingDesk(pathname)) void navigate("/soan");
  }

  return (
    <div ref={box} className="relative min-w-0">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="chon-mon-soan"
        aria-label={`Đang soạn: ${label(subject)}. Đổi môn`}
        className="tq-doi-mon"
        onClick={() => setOpen(!open)}
      >
        <Face subject={subject} />
        <span className="grid min-w-0 text-left leading-tight">
          <small>Đang soạn</small>
          <b className="truncate">{label(subject)}</b>
        </span>
        <Icon name="open" />
      </button>
      {open && (
        <div
          id="chon-mon-soan"
          className="tq-khung z-30 p-2 max-sm:fixed max-sm:inset-x-4 max-sm:top-[calc(var(--dau)+0.25rem)] sm:absolute sm:top-full sm:left-0 sm:mt-2 sm:w-112"
        >
          <ul className="grid grid-cols-2 gap-1">
            {[null, ...openSubjects().map((s) => s.subject)].map((code) => (
              <li key={code ?? ""}>
                <button
                  type="button"
                  aria-pressed={code === subject}
                  className="tq-chon-mon"
                  onClick={() => pick(code)}
                >
                  <Face subject={code} />
                  {label(code)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
