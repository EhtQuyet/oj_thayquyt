import { joinClassroomInputSchema, JOIN_CODE_LENGTH, type MyClassroom } from "@thayquyt/contracts";
import { ActionIcon, Button, TextField } from "@thayquyt/ui";
import { subjectLine } from "../../lib/subjects.ts";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { classes } from "../../lib/classes.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
import { FormFailure } from "../account/parts.tsx";
import { isOn, MeetingLink, sessionTime } from "./parts.tsx";

export function ClassesPage() {
  const { state, retry } = useLoad(classes.mine);
  const code = useSearchParams()[0].get("ma") ?? "";
  return (
    <>
      <title>Lớp - ThayQuyt</title>
      <LoadView page state={state} retry={retry} what="các lớp của em">
        {(list) => (
          <>
            <PageHead
              icon="people"
              title={list.length === 0 ? "Vào lớp" : "Lớp của em"}
              lead={list.length === 0 && "Có mã lớp thầy cô đưa là vào được ngay."}
            />
            <div
              className={
                list.length > 0
                  ? "mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]"
                  : "mt-5 max-w-xl"
              }
            >
              {list.length > 0 && <List list={list} />}
              <JoinForm code={code} main={list.length === 0 || code !== ""} />
            </div>
          </>
        )}
      </LoadView>
    </>
  );
}

function JoinForm({ code, main }: { code: string; main: boolean }) {
  const navigate = useNavigate();
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: joinClassroomInputSchema,
    async send({ joinCode }) {
      const { id } = await classes.join(joinCode);
      await navigate(`/lop/${id}`);
    },
  });
  return (
    <form
      noValidate
      aria-label="Vào lớp"
      className="tq-khung grid gap-4 p-5"
      onSubmit={(e) => void onSubmit(e)}
    >
      <TextField
        name="joinCode"
        label={`Mã lớp thầy cô đưa, ${JOIN_CODE_LENGTH} ký tự`}
        placeholder="AB23 CD45"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        defaultValue={code}
        error={errors.joinCode}
      />
      <Button type="submit" variant={main ? "primary" : "secondary"} disabled={pending}>
        {pending ? "Đang vào" : "Vào lớp"}
      </Button>
      {failure && <FormFailure>{failure.message}</FormFailure>}
    </form>
  );
}

function List({ list }: { list: MyClassroom[] }) {
  const [now] = useState(() => Date.now());
  return (
    <ul className="grid gap-5 xl:grid-cols-2">
      {list.map(({ id, name, subject, grade, teacher, nextSession }) => {
        const on = nextSession !== null && isOn(nextSession, now);
        return (
          <li key={id} className="tq-the">
            <div className="flex items-center gap-4 p-5">
              <span className="tq-o-hinh">
                <ActionIcon name="people" size={28} />
              </span>
              <div className="min-w-0">
                <h2 className="text-xl">
                  <Link to={`/lop/${id}`} className="tq-phu-dong wrap-anywhere">
                    {name}
                  </Link>
                </h2>
                <p className="text-muc-nhat">
                  {subjectLine({ subject, grade })}, {teacher}
                </p>
              </div>
            </div>
            <div className="mt-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-ke px-5 py-3">
              {nextSession ? (
                <>
                  <div className="min-w-0 flex-1 basis-52">
                    <p className="font-medium wrap-anywhere">{nextSession.title}</p>
                    <p className="text-sm text-muc-nhat">
                      {on ? "Đang học, " : "Buổi tới: "}
                      {sessionTime(nextSession)}
                    </p>
                  </div>
                  <MeetingLink schedule={nextSession} main={on} />
                </>
              ) : (
                <p className="text-muc-nhat">Chưa có lịch học sắp tới.</p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
