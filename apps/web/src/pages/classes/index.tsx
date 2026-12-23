import { joinClassroomInputSchema, JOIN_CODE_LENGTH, type MyClassroom } from "@thayquyt/contracts";
import { Button, TextField } from "@thayquyt/ui";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Band } from "../../band.tsx";
import { classes } from "../../lib/classes.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { LoadView } from "../../load-view.tsx";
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
            <Band className="pt-10 pb-10">
              <h1 className="text-4xl sm:text-5xl">
                {list.length === 0 ? "Vào lớp" : "Lớp của em"}
              </h1>
              <JoinForm code={code} main={list.length === 0 || code !== ""} />
            </Band>
            {list.length > 0 && <List list={list} />}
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
      className="tq-khung mt-6 grid max-w-xl items-end gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto]"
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
      {failure && (
        <div className="sm:col-span-2">
          <FormFailure>{failure.message}</FormFailure>
        </div>
      )}
    </form>
  );
}

function List({ list }: { list: MyClassroom[] }) {
  const [now] = useState(() => Date.now());
  return (
    <ul className="mt-8 border-t-3 border-ke">
      {list.map(({ id, name, teacher, nextSession }) => (
        <li
          key={id}
          className="grid items-center gap-x-8 gap-y-1 border-b-3 border-ke py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
        >
          <div className="min-w-0">
            <h2 className="text-2xl">
              <Link to={`/lop/${id}`} className="inline-flex min-h-11 items-center wrap-anywhere">
                {name}
              </Link>
            </h2>
            <p className="text-muc-nhat">{teacher}</p>
          </div>
          {nextSession ? (
            <p className="min-w-0 wrap-anywhere">
              {isOn(nextSession, now) ? "Đang học: " : "Buổi tới: "}
              {nextSession.title}
              <span className="block text-muc-nhat">{sessionTime(nextSession)}</span>
            </p>
          ) : (
            <p className="text-muc-nhat">Chưa có lịch học sắp tới.</p>
          )}
          {nextSession && <MeetingLink schedule={nextSession} />}
        </li>
      ))}
    </ul>
  );
}
