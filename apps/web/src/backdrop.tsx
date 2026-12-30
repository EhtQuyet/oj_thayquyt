import { Art } from "@thayquyt/ui";
import { Fragment } from "react";
import { openSubjects } from "./lib/subjects.ts";
import { SubjectIcon } from "./subject-icon.tsx";

/** Số chỗ đặt hình khai trong `.tq-nen-chim`. */
const PLACES = 8;

/** Quýt bot và hình các môn đang mở, in chìm sau mọi trang học. Phòng thi và trang quản lý để nền trơn. */
export function Backdrop() {
  const subjects = openSubjects();
  if (subjects.length === 0) return null;
  return (
    <div aria-hidden="true" className="tq-nen-chim">
      {Array.from({ length: PLACES }, (_, place) => {
        // Cứ năm chỗ thì có một quýt bot, còn lại lần lượt là các môn.
        const subject = subjects[(place - Math.ceil(place / 5)) % subjects.length];
        return (
          <Fragment key={place}>
            {place % 5 === 0 || !subject ? (
              <Art name="bot" size={128} />
            ) : (
              <SubjectIcon name={subject.icon} />
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
