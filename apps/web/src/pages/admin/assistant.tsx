import {
  type AssistantModel,
  type AssistantSettings,
  saveAssistantBodySchema,
} from "@thayquyt/contracts";
import { Button, TextAreaField, TextField, useConfirm } from "@thayquyt/ui";
import { useEffect, useState } from "react";
import { assistantDesk } from "../../lib/assistant.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { LoadView } from "../../load-view.tsx";
import { DeskHead } from "../../page-head.tsx";
import { TaskFailure, useTask } from "../../task.tsx";

const DIGITS = { maximumFractionDigits: 3 };
const usd = (value: number) => `${value.toLocaleString("vi-VN", DIGITS)} đô la`;
const count = (value: number) => value.toLocaleString("vi-VN");

export function AssistantPage() {
  const { state, retry } = useLoad(assistantDesk.read);
  return (
    <>
      <title>Bot hỏi đáp - ThayQuyt</title>
      <LoadView page state={state} retry={retry} what="cấu hình bot">
        {(initial) => <Room initial={initial} />}
      </LoadView>
    </>
  );
}

function Room({ initial }: { initial: AssistantSettings }) {
  const [settings, setSettings] = useState(initial);
  const [saved, setSaved] = useState(0);
  const { enabled, key, usage } = settings;
  const update = (next: AssistantSettings) => {
    setSettings(next);
    setSaved(saved + 1);
  };
  return (
    <>
      <DeskHead
        icon="chat"
        title="Bot hỏi đáp"
        lead={
          <span className="mt-1 flex items-center gap-3 text-lg text-muc">
            <span className="tq-led" data-den={enabled && key.state === "ok" ? "xanh" : "do"} />
            {enabled && key.state === "ok" ? "Đang bật cho mọi người" : "Đang tắt"}
          </span>
        }
      />
      <div className="mt-6 grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
        {/* Lưu xong thì dựng lại form, để ô khoá trống trở lại. */}
        <SettingsForm key={saved} settings={settings} saved={saved > 0} onSaved={update} />
        <div className="grid gap-6">
          <Trial hasKey={key.state === "ok"} model={settings.model} />
          <Usage usage={usage} />
        </div>
      </div>
    </>
  );
}

function SettingsForm({
  settings,
  saved,
  onSaved,
}: {
  settings: AssistantSettings;
  saved: boolean;
  onSaved: (next: AssistantSettings) => void;
}) {
  const { key } = settings;
  const [model, setModel] = useState(settings.model);
  const [ask, dialog] = useConfirm();
  const removal = useTask();
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: saveAssistantBodySchema,
    read: ({ enabled, apiKey, ...rest }) => ({
      ...rest,
      enabled: enabled === "on",
      apiKey: apiKey || undefined,
    }),
    send: async (input) => onSaved(await assistantDesk.save(input)),
  });

  async function removeKey() {
    const yes = await ask({
      title: "Xoá khoá API?",
      text: "Bot tắt ngay với mọi người. Muốn dùng lại thì phải nhập khoá mới.",
      action: "Xoá khoá",
    });
    if (yes) await removal.run(async () => onSaved(await assistantDesk.removeKey()));
  }

  return (
    <form noValidate onSubmit={(e) => void onSubmit(e)} className="tq-khung grid gap-5 p-5 sm:p-6">
      {dialog}
      <label className="inline-flex min-h-11 items-center gap-3 font-semibold">
        <input
          type="checkbox"
          name="enabled"
          className="size-5 shrink-0"
          defaultChecked={settings.enabled}
        />
        Cho mọi người đã đăng nhập hỏi bot
      </label>

      <div>
        <TextField
          name="apiKey"
          type="password"
          autoComplete="off"
          spellCheck={false}
          label="Khoá API của OpenRouter"
          placeholder={key.state === "ok" ? `Đang dùng khoá kết thúc bằng ${key.lastFour}` : ""}
          error={errors.apiKey}
          hint={
            key.state === "ok" ? (
              "Bỏ trống để giữ khoá đang dùng."
            ) : (
              <>
                {key.state === "unreadable" &&
                  "Khoá cũ không mở được nữa vì máy chủ đã đổi AUTH_TOKEN_SECRET. "}
                Tạo khoá ở{" "}
                <a href="https://openrouter.ai/settings/keys" target="_blank" rel="noreferrer">
                  trang khoá của OpenRouter
                </a>{" "}
                và đặt luôn hạn mức tiền cho khoá đó.
              </>
            )
          }
        />
        {key.state !== "missing" && (
          <Button
            icon="trash"
            variant="danger"
            className="mt-3"
            disabled={removal.busy}
            onClick={() => void removeKey()}
          >
            Xoá khoá
          </Button>
        )}
        <TaskFailure failure={removal.failure} />
      </div>

      <ModelField value={model} onChange={setModel} error={errors.model} />

      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          name="dailyLimit"
          type="number"
          label="Mỗi người hỏi tối đa một ngày"
          defaultValue={settings.dailyLimit}
          error={errors.dailyLimit}
        />
        <TextField
          name="totalDailyLimit"
          type="number"
          label="Cả trang hỏi tối đa một ngày"
          hint="Mỗi lần thầy cô nhờ AI soạn nháp cũng tính một câu."
          defaultValue={settings.totalDailyLimit}
          error={errors.totalDailyLimit}
        />
      </div>

      <TextAreaField
        name="instructions"
        label="Lời dặn thêm cho bot"
        rows={4}
        maxLength={2000}
        defaultValue={settings.instructions}
        error={errors.instructions}
        hint="Có thể để trống. Bot đã được dặn sẵn: nói tiếng Việt, chỉ gợi ý chứ không viết lời giải, chỉ trả lời chuyện học Tin."
      />

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? "Đang lưu" : "Lưu cấu hình"}
        </Button>
        <p role="status">{saved && !pending && !failure && "Đã lưu."}</p>
      </div>
      {failure && (
        <p role="alert" className="text-but-do">
          {failure.message}
        </p>
      )}
    </form>
  );
}

/** Model chủ trang hay dùng, để sẵn trong danh sách. */
const FAST_MODEL = "openai/gpt-oss-120b:nitro";
const ROUTES: Record<string, string> = {
  ":nitro": " Đuôi :nitro ưu tiên nơi chạy nhanh nhất, giá thật có thể cao hơn.",
  ":floor": " Đuôi :floor ưu tiên nơi chạy rẻ nhất, có thể chậm hơn.",
};

function ModelField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error: string | undefined;
}) {
  const [models, setModels] = useState<AssistantModel[] | null>([]);
  useEffect(() => {
    let left = false;
    assistantDesk.models().then(
      (list) => !left && setModels(list),
      () => !left && setModels(null),
    );
    return () => {
      left = true;
    };
  }, []);
  // OpenRouter không liệt kê bản có đuôi chọn nơi chạy, nên tra tên theo model gốc.
  const [base, route] = value.trim().split(/(?=:(?:nitro|floor)$)/);
  const chosen = models?.find((m) => m.id === base);
  return (
    <div>
      <TextField
        name="model"
        label="Model"
        list="cac-model"
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        error={error}
        hint={
          chosen
            ? `${chosen.name}. Một triệu token câu hỏi ${usd(chosen.inputPrice)}, một triệu token câu trả lời ${usd(chosen.outputPrice)}.${ROUTES[route ?? ""] ?? ""}`
            : models === null
              ? "Chưa lấy được danh sách model. Vẫn gõ mã model vào được."
              : models.length > 0
                ? "Không có model này trong danh sách của OpenRouter."
                : "Đang lấy danh sách model và giá."
        }
      />
      <datalist id="cac-model">
        <option value={FAST_MODEL}>gpt-oss-120b, ưu tiên nơi chạy nhanh nhất</option>
        {models?.map((m) => (
          <option key={m.id} value={m.id}>
            {`${m.name}: ${usd(m.inputPrice)} / ${usd(m.outputPrice)}`}
          </option>
        ))}
      </datalist>
    </div>
  );
}

function Trial({ hasKey, model }: { hasKey: boolean; model: string }) {
  const { busy, failure, run } = useTask();
  const [answer, setAnswer] = useState<{ reply: string; seconds: number } | null>(null);
  return (
    <section className="tq-khung p-5">
      <h2 className="text-xl">Hỏi thử</h2>
      <p className="mt-1 text-muc-nhat">
        Gửi một câu mẫu bằng cấu hình đã lưu, kể cả khi bot còn tắt.
      </p>
      <Button
        variant="secondary"
        className="mt-4"
        disabled={!hasKey || busy}
        onClick={() => {
          setAnswer(null);
          void run(async () => setAnswer(await assistantDesk.test()));
        }}
      >
        {busy ? "Đang chờ trả lời" : "Gửi câu mẫu"}
      </Button>
      {!hasKey && <p className="mt-3">Lưu khoá API trước đã.</p>}
      <TaskFailure failure={failure} />
      {answer && (
        <div role="status" className="mt-4">
          <p className="wrap-anywhere whitespace-pre-line">{answer.reply}</p>
          <p className="mt-2 text-sm text-muc-nhat wrap-anywhere">
            {model}, {answer.seconds.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} giây
          </p>
        </div>
      )}
    </section>
  );
}

function Usage({ usage: { today, month } }: { usage: AssistantSettings["usage"] }) {
  const rows: [string, (u: typeof today) => string][] = [
    ["Người hỏi", (u) => count(u.people)],
    ["Câu hỏi", (u) => count(u.questions)],
    ["Token", (u) => count(u.tokens)],
    ["Tiền", (u) => usd(u.costUsd)],
  ];
  return (
    <section className="tq-khung p-5">
      <h2 className="text-xl">Đã dùng</h2>
      <table className="mt-3 w-full tabular-nums">
        <thead>
          <tr className="text-sm text-muc-nhat">
            <td />
            <th scope="col" className="py-1 text-right font-medium">
              Hôm nay
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              30 ngày
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, show]) => (
            <tr key={name} className="border-t border-ke">
              <th scope="row" className="py-2 text-left font-medium">
                {name}
              </th>
              <td className="py-2 text-right">{show(today)}</td>
              <td className="py-2 text-right">{show(month)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-sm text-muc-nhat">
        Tiền theo số OpenRouter báo cho từng câu, chưa gồm câu hỏi thử. Trang không lưu nội dung hỏi
        đáp.
      </p>
    </section>
  );
}
