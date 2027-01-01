import {
  DAILY_TASKS,
  EGG_PRICE,
  type Pet,
  PET_FOODS,
  PET_GROWN,
  PET_ITEMS,
  PET_SPECIES,
  PET_STAGES,
  type PetHome,
  petFoodSchema,
  type PetItem,
  petItemSchema,
  type PetSpecies,
  stageOf,
  TASK_GROWTH,
} from "@thayquyt/contracts";
import { Button, FOOD_ART, JOURNEY_ART, PET_ART, PET_ITEM_ART, TextField } from "@thayquyt/ui";
import { type CSSProperties, type ReactNode, useState } from "react";
import { playSound } from "../../lib/game-sound.ts";
import { loadWallet } from "../../lib/game-wallet.ts";
import { pets } from "../../lib/library.ts";
import {
  FOOD_NAMES,
  ITEM_NAMES,
  petImage,
  SLOT_NAMES,
  SPECIES_NAMES,
  STAGE_NAMES,
  TASKS,
} from "../../lib/pet-look.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { Confetti } from "./play.tsx";
import { GameBar, num } from "./screen.tsx";

/** Nhà thú cưng: bạn đồng hành ở giữa, nhiệm vụ trong ngày một bên, cửa hàng một bên. */
export function PetPage() {
  const { state, retry } = useLoad(pets.home);
  return (
    <>
      <title>Thú cưng - ThayQuyt</title>
      <GameBar
        title="Thú cưng"
        mark={<img src={PET_ART.cat[1]} alt="" width={40} height={40} />}
        back={{ to: "/hanh-trinh", label: "Bản đồ" }}
      />
      <LoadView state={state} retry={retry} what="nhà thú cưng" page>
        {(home) => <Home first={home} />}
      </LoadView>
    </>
  );
}

/** Làm một việc rồi thay cả nhà bằng bản máy chủ trả về. */
type Act = (work: () => Promise<PetHome>, then?: () => void) => void;

function Home({ first }: { first: PetHome }) {
  const [home, setHome] = useState(first);
  const task = useTask();
  /** Mỗi lần ăn hay lớn thêm là một nhịp nhảy mới. */
  const [joy, setJoy] = useState(0);
  const [grown, setGrown] = useState(false);
  const pet = home.pets.find((p) => p.active);
  const act: Act = (work, then) =>
    void task.run(async () => {
      const next = await work();
      const after = next.pets.find((p) => p.id === pet?.id);
      const bigger = !!pet && !!after && stageOf(after.growth) > stageOf(pet.growth);
      if (after && pet && after.growth > pet.growth) setJoy((n) => n + 1);
      setGrown(bigger);
      playSound(bigger ? "crystal" : "star");
      setHome(next);
      void loadWallet();
      then?.();
    });
  const scene =
    home.items.find((i) => i.placed && PET_ITEMS[i.item].slot === "scene")?.item ?? "garden";
  return (
    <section
      className="tq-nha-thu"
      data-chua={!pet || undefined}
      style={{ "--canh": `url("${PET_ITEM_ART[scene]}")` } as CSSProperties}
      aria-label="Nhà thú cưng"
    >
      {grown && <Confetti key={joy} />}
      {pet ? (
        <>
          <Stage home={home} pet={pet} joy={joy} grown={grown} />
          <Panel title="Nhiệm vụ hôm nay" slot="viec">
            <Tasks home={home} pet={pet} busy={task.busy} act={act} />
          </Panel>
          <Shop home={home} pet={pet} task={task} act={act} />
        </>
      ) : (
        <div className="tq-nha-bang" data-cho="chon">
          <h2 className="text-2xl">Chọn quả trứng đầu tiên của em</h2>
          <p className="mt-1">
            Em học thì trứng nở, rồi bạn ấy lớn dần. Quả đầu tiên là quà của Quýt.
          </p>
          <Eggs home={home} task={task} act={act} />
        </div>
      )}
    </section>
  );
}

function Panel({ title, slot, children }: { title: string; slot: string; children: ReactNode }) {
  return (
    <div className="tq-nha-bang" data-cho={slot}>
      <h2 className="text-xl">{title}</h2>
      {children}
    </div>
  );
}

function Stage({
  home,
  pet,
  joy,
  grown,
}: {
  home: PetHome;
  pet: Pet;
  joy: number;
  grown: boolean;
}) {
  const stage = stageOf(pet.growth);
  const next = PET_STAGES[stage + 1];
  const placed = home.items.filter((i) => i.placed && PET_ITEMS[i.item].slot !== "scene");
  return (
    <div className="tq-nha-san">
      <div className="tq-nha-tuoi">
        <h2>{pet.name}</h2>
        <p role="status">
          {grown
            ? stage === 1
              ? "Trứng nở rồi!"
              : stage === 2
                ? "Bạn ấy lớn thêm rồi!"
                : "Bạn ấy đã trưởng thành!"
            : home.asleep
              ? "Đang ngủ. Em học một bài là bạn ấy dậy."
              : STAGE_NAMES[stage]}
        </p>
        {next ? (
          <>
            <progress value={pet.growth} max={next} aria-label="Điểm lớn" />
            <p className="text-sm">
              {pet.growth} trên {next} điểm để {stage === 0 ? "nở" : "lớn thêm"}
            </p>
          </>
        ) : (
          <p className="text-sm">Bạn ấy đã lớn hết cỡ. Em nhận thêm một quả trứng nữa nhé.</p>
        )}
      </div>
      <div className="tq-nha-dat">
        {placed.map(({ item }) => (
          <img key={item} src={PET_ITEM_ART[item]} alt="" data-o={PET_ITEMS[item].slot} />
        ))}
        <div className="tq-thu" data-ngu={home.asleep || undefined}>
          <img
            key={joy}
            src={petImage(pet)}
            alt={`${SPECIES_NAMES[pet.species]} ${pet.name}`}
            data-trung={stage === 0 || undefined}
            data-vui={joy > 0 || undefined}
          />
          {home.asleep && <span aria-hidden="true">z z z</span>}
        </div>
      </div>
    </div>
  );
}

const Coins = ({ children }: { children: ReactNode }) => (
  <span className="tq-gia-xu">
    <img src={JOURNEY_ART.coin} alt="" width={22} height={22} />
    {children}
    <span className="sr-only"> xu</span>
  </span>
);

function Tasks({ home, pet, busy, act }: { home: PetHome; pet: Pet; busy: boolean; act: Act }) {
  return (
    <>
      <p className="mt-1">
        Xong mỗi việc được {DAILY_TASKS.level.coins} xu
        {pet.growth < PET_GROWN && `, ${pet.name} thêm ${TASK_GROWTH} điểm lớn`}.
      </p>
      <ul className="tq-nha-viec">
        {home.tasks.map(({ task, done, claimed }) => {
          const { need } = DAILY_TASKS[task];
          const { name, go, to } = TASKS[task];
          return (
            <li key={task}>
              <p className="font-semibold">{name}</p>
              {claimed ? (
                <p>Đã nhận thưởng</p>
              ) : done >= need ? (
                <Button disabled={busy} onClick={() => act(() => pets.claim(task))}>
                  Nhận thưởng
                </Button>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <span>
                    {done} trên {need}
                  </span>
                  <ActionLink icon="right" to={to}>
                    {go}
                  </ActionLink>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

const TABS = { food: "Thức ăn", items: "Trang trí", friends: "Các bạn" } as const;
type Task = ReturnType<typeof useTask>;

function Shop({ home, pet, task, act }: { home: PetHome; pet: Pet; task: Task; act: Act }) {
  const [tab, setTab] = useState<keyof typeof TABS>("food");
  return (
    <div className="tq-nha-bang" data-cho="hang">
      <div role="group" aria-label="Cửa hàng" className="tq-nha-tab">
        {(Object.keys(TABS) as (keyof typeof TABS)[]).map((key) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>
            {TABS[key]}
          </button>
        ))}
      </div>
      <TaskFailure failure={task.failure} />
      {tab === "food" && <Food home={home} pet={pet} busy={task.busy} act={act} />}
      {tab === "items" && <Items home={home} busy={task.busy} act={act} />}
      {tab === "friends" && <Friends home={home} pet={pet} task={task} act={act} />}
    </div>
  );
}

function Food({ home, pet, busy, act }: { home: PetHome; pet: Pet; busy: boolean; act: Act }) {
  const egg = stageOf(pet.growth) === 0;
  const full = pet.growth >= PET_GROWN;
  return (
    <>
      {(egg || full) && (
        <p className="mt-4">
          {egg
            ? "Trứng chưa ăn được. Em nhận thưởng hai nhiệm vụ là trứng nở."
            : `${pet.name} đã lớn hết cỡ nên không cần ăn thêm.`}
        </p>
      )}
      <ul className="tq-nha-hang">
        {petFoodSchema.options.map((food) => {
          const { price, growth } = PET_FOODS[food];
          return (
            <li key={food}>
              <img src={FOOD_ART[food]} alt="" width={72} height={72} />
              <div>
                <b>{FOOD_NAMES[food]}</b>
                <span>Thêm {growth} điểm lớn</span>
              </div>
              <Button
                variant="secondary"
                disabled={busy || egg || full || home.coins < price}
                aria-label={`Cho ăn ${FOOD_NAMES[food]}, ${price} xu`}
                onClick={() => act(() => pets.feed(food))}
              >
                <Coins>{price}</Coins>
              </Button>
            </li>
          );
        })}
      </ul>
      {!full && home.coins < PET_FOODS.tangerine.price && (
        <p>Em hết xu rồi. Qua ải và làm nhiệm vụ thì có thêm.</p>
      )}
    </>
  );
}

function Items({ home, busy, act }: { home: PetHome; busy: boolean; act: Act }) {
  const mine = new Map(home.items.map((i) => [i.item, i.placed]));
  const placedScene = home.items.some((i) => i.placed && PET_ITEMS[i.item].slot === "scene");
  const button = (item: PetItem) => {
    const { slot, price } = PET_ITEMS[item];
    const placed = item === "garden" ? !placedScene : mine.get(item);
    if (placed && slot === "scene") return <span className="text-center">Đang dùng</span>;
    if (placed === undefined)
      return (
        <Button
          variant="secondary"
          disabled={busy || home.coins < price}
          aria-label={`Mua ${ITEM_NAMES[item]}, ${price} xu`}
          onClick={() => act(() => pets.buy(item))}
        >
          <Coins>{price}</Coins>
        </Button>
      );
    return (
      <Button
        variant="secondary"
        disabled={busy}
        aria-label={`${placed ? "Cất" : "Bày"} ${ITEM_NAMES[item]}`}
        onClick={() => act(() => pets.place(item, !placed))}
      >
        {placed ? "Cất" : "Bày"}
      </Button>
    );
  };
  return (
    <ul className="tq-nha-hang">
      {petItemSchema.options.map((item) => {
        const { slot } = PET_ITEMS[item];
        return (
          <li key={item}>
            <img
              src={PET_ITEM_ART[item]}
              alt=""
              width={72}
              height={72}
              data-canh={slot === "scene" || undefined}
            />
            <div>
              <b>{ITEM_NAMES[item]}</b>
              <span>{SLOT_NAMES[slot]}</span>
            </div>
            {button(item)}
          </li>
        );
      })}
    </ul>
  );
}

function Friends({ home, pet, task, act }: { home: PetHome; pet: Pet; task: Task; act: Act }) {
  const [adding, setAdding] = useState(false);
  const rename = (data: FormData) => {
    const name = String(data.get("petName") ?? "").trim();
    if (name && name !== pet.name) act(() => pets.save(pet.id, name, true));
  };
  if (adding)
    return (
      <>
        <Eggs home={home} task={task} act={act} onDone={() => setAdding(false)} />
        <Button variant="secondary" className="mt-3" onClick={() => setAdding(false)}>
          Quay lại
        </Button>
      </>
    );
  return (
    <>
      <ul className="tq-nha-hang">
        {home.pets.map((p) => (
          <li key={p.id}>
            <img src={petImage(p)} alt="" width={72} height={72} />
            <div>
              <b className="wrap-anywhere">{p.name}</b>
              <span>{STAGE_NAMES[stageOf(p.growth)]}</span>
            </div>
            {p.active ? (
              <span className="text-center">Đang đi cùng</span>
            ) : (
              <Button
                variant="secondary"
                disabled={task.busy}
                aria-label={`Đi cùng ${p.name}`}
                onClick={() => act(() => pets.save(p.id, p.name, true))}
              >
                Đi cùng
              </Button>
            )}
          </li>
        ))}
      </ul>
      <form
        key={pet.id}
        className="mt-4 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          rename(new FormData(e.currentTarget));
        }}
      >
        <div className="min-w-0 flex-1">
          <TextField
            name="petName"
            label={`Đổi tên ${pet.name}`}
            defaultValue={pet.name}
            maxLength={20}
            required
          />
        </div>
        <Button type="submit" variant="secondary" disabled={task.busy}>
          Lưu
        </Button>
      </form>
      {home.pets.length < PET_SPECIES.length && (
        <Button variant="secondary" className="mt-4" onClick={() => setAdding(true)}>
          Nhận thêm trứng
        </Button>
      )}
    </>
  );
}

/** Chọn trứng và đặt tên. Quả đầu tiên được tặng. */
function Eggs({
  home,
  task,
  act,
  onDone,
}: {
  home: PetHome;
  task: Task;
  act: Act;
  onDone?: () => void;
}) {
  const left = PET_SPECIES.filter((s) => home.pets.every((p) => p.species !== s));
  const [species, setSpecies] = useState<PetSpecies | undefined>(left[0]);
  const price = home.pets.length === 0 ? 0 : EGG_PRICE;
  if (!species) return null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const name = String(new FormData(e.currentTarget).get("eggName") ?? "").trim();
        if (name) act(() => pets.adopt(species, name), onDone);
      }}
    >
      <fieldset className="tq-chon-trung">
        <legend className="sr-only">Chọn trứng</legend>
        {left.map((s) => (
          <label key={s}>
            <input
              type="radio"
              name="species"
              value={s}
              checked={s === species}
              onChange={() => setSpecies(s)}
            />
            <img src={PET_ART[s][0]} alt="" width={112} height={112} />
            {SPECIES_NAMES[s]}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-48">
          <TextField name="eggName" label="Đặt tên cho bạn ấy" maxLength={20} required />
        </div>
        <Button type="submit" disabled={task.busy || home.coins < price}>
          Nhận trứng
        </Button>
      </div>
      {price > 0 && (
        <p className="mt-3">
          Mỗi quả giá {num(price)} xu, em đang có {num(home.coins)} xu.
        </p>
      )}
      {home.pets.length === 0 && <TaskFailure failure={task.failure} />}
    </form>
  );
}
