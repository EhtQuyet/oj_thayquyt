import type { JourneyReport } from "@thayquyt/contracts";
import { useCallback } from "react";
import { classDesk } from "../../../lib/classes.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { ListFrame } from "../../../list-frame.tsx";
import { LoadView } from "../../../load-view.tsx";
import { FormulaText } from "../../../formula-text.tsx";
import { Stars } from "../../game/stars.tsx";

/** Một chặng đã giao: từng em tới ải nào, và câu nào cả lớp hay sai. */
export function JourneyReportPane({ itemId }: { itemId: string }) {
  const load = useCallback(() => classDesk.journeyReport(itemId), [itemId]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView state={state} retry={retry} what="kết quả hành trình">
      {(report) => <View report={report} />}
    </LoadView>
  );
}

function View({ report: { title, levels, students, hard } }: { report: JourneyReport }) {
  return (
    <>
      <ListFrame title={title}>
        {students.length === 0 ? (
          <p>Lớp chưa có học sinh.</p>
        ) : (
          <div className="tq-bang" tabIndex={0} role="region" aria-label="Số sao từng em">
            <table className="min-w-full">
              <thead>
                <tr>
                  <th scope="col">Học sinh</th>
                  {levels.map((level) => (
                    <th key={level.id} scope="col" className="min-w-36 max-w-52 wrap-anywhere">
                      {level.title}
                      <span className="block text-sm text-muc-nhat">
                        {level.passed} trên {students.length} em qua
                      </span>
                    </th>
                  ))}
                  <th scope="col" className="min-w-28">
                    Trả lời sai
                  </th>
                  <th scope="col" className="min-w-32">
                    Xem lời giải
                  </th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id}>
                    <th scope="row" className="max-w-56 min-w-32 wrap-anywhere sm:min-w-44">
                      {s.displayName}
                    </th>
                    {s.stars.map((stars, i) => (
                      <td key={levels[i]?.id ?? i}>
                        {stars === null ? (
                          <span className="text-muc-nhat">Chưa vào</span>
                        ) : stars === 0 ? (
                          "Đang dở"
                        ) : (
                          <Stars count={stars} size={20} />
                        )}
                      </td>
                    ))}
                    <td>{s.wrong} lần</td>
                    <td>{s.opened} lần</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-sm text-muc-nhat">
          Số sao là lần tốt nhất của em. Lượt chơi từ trước khi giao cũng được tính.
        </p>
      </ListFrame>
      <ListFrame title="Câu hay sai ngay lần đầu">
        {hard.length === 0 ? (
          <p>Chưa có câu nào các em trả lời sai.</p>
        ) : (
          <ul className="tq-ds">
            {hard.map((q) => (
              <li
                key={q.id}
                className="grid items-center gap-x-6 gap-y-1 md:grid-cols-[minmax(0,1fr)_16rem]"
              >
                <div className="min-w-0">
                  <p className="line-clamp-3 wrap-anywhere">
                    <FormulaText>{q.prompt}</FormulaText>
                  </p>
                  <p className="text-sm text-muc-nhat">
                    {q.level}
                    {q.topic && `. Chủ đề ${q.topic}`}
                  </p>
                </div>
                <span>
                  {q.met - q.right} trên {q.met} em sai lần đầu
                </span>
              </li>
            ))}
          </ul>
        )}
      </ListFrame>
    </>
  );
}
