import { ActionIcon, Button, Icon, JOURNEY_ART } from "@thayquyt/ui";
import type { ComponentProps, CSSProperties, MouseEvent, ReactNode } from "react";
import { Navigate, Outlet, ScrollRestoration, useParams } from "react-router";
import { levelOf, type Subject } from "@thayquyt/contracts";
import {
  canFullScreen,
  enterFullScreen,
  leaveFullScreen,
  useFullScreen,
} from "../../lib/full-screen.ts";
import { useWallet, useWalletOwner } from "../../lib/game-wallet.ts";
import { playSound, setSound, useSound } from "../../lib/game-sound.ts";
import { useSession } from "../../lib/session.ts";
import { loadSubjects, subjectBySlug, useSubjects } from "../../lib/subjects.ts";
import { Face } from "../../face.tsx";
import { Loading } from "../../loading.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { NotFoundPage } from "../not-found.tsx";

// Game có thanh trên riêng, không dùng đầu trang của trang học. soi-bo-qua: h1

/** Bấm nút hay liên kết nào trong game cũng có tiếng nhẹ. */
const tapSound = ({ target }: MouseEvent) => {
  if (target instanceof Element && target.closest("a, button")) playSound("tap");
};

/** Khung của thế giới game: chiếm cả cửa sổ, không có menu, chân trang và bot của trang học. */
export function GameWorld() {
  const subjects = useSubjects();
  const session = useSession();
  useWalletOwner(session.status === "user" ? session.user.id : undefined);
  const locked = session.status === "user" && session.user.mustChangePassword;
  return (
    <main className="tq-game" onClick={tapSound}>
      <ScrollRestoration />
      {locked ? (
        <Navigate to="/doi-mat-khau" replace />
      ) : subjects.status === "ready" ? (
        <Outlet />
      ) : subjects.status === "loading" ? (
        <Loading page>Đang mở thế giới game</Loading>
      ) : (
        <div role="alert" className="tq-khung m-6 p-6">
          <p className="mb-4">Chưa mở được game. Kiểm tra mạng rồi thử lại.</p>
          <Button variant="secondary" onClick={() => void loadSubjects()}>
            Tải lại
          </Button>
        </div>
      )}
    </main>
  );
}

/** Vùng đất của một môn: chữ trên đường dẫn không khớp môn nào đang mở thì báo không có trang. */
export function InSubject({ page: Page }: { page: (props: { subject: Subject }) => ReactNode }) {
  const info = subjectBySlug(useParams().mon ?? "");
  return info ? <Page key={info.subject} subject={info.subject} /> : <NotFoundPage />;
}

/**
 * Một cảnh game: bảng nội dung ở trên, nhân vật đứng trên mặt đất của chính cảnh đó ở dưới. Màn hẹp
 * thì mặt đất lên trên để em thấy Quýt trước khi đọc câu hỏi.
 */
export function Arena({
  scene,
  ground,
  children,
  ...rest
}: {
  scene: string;
  ground: ReactNode;
  children: ReactNode;
} & Omit<ComponentProps<"section">, "children">) {
  return (
    <section
      className="tq-dau-truong"
      style={{ "--canh": `url("${scene}")` } as CSSProperties}
      {...rest}
    >
      <div className="tq-bang-vung">
        <div className="tq-bang">{children}</div>
      </div>
      <div className="tq-mat-dat">{ground}</div>
    </section>
  );
}

/** Đồ em đang có: hình, số, và tên để máy đọc. */
export function Pill({
  image,
  name,
  children,
}: {
  image: string;
  name: string;
  children: ReactNode;
}) {
  return (
    <div>
      <dt>
        <img src={image} alt={name} title={name} width={28} height={28} />
      </dt>
      <dd>{children}</dd>
    </div>
  );
}
export const num = (n: number) => n.toLocaleString("vi-VN");

/** Cấp của em và thanh XP tới cấp sau. */
function LevelPill({ xp }: { xp: number }) {
  const { level, from, to } = levelOf(xp);
  return (
    <div title={`${num(xp)} XP, còn ${num(to - xp)} XP nữa là lên cấp ${level + 1}`}>
      <dt className="tq-dau-xp">XP</dt>
      <dd className="tq-cap-game">
        Cấp {level}
        <progress value={xp - from} max={to - from} aria-label={`Tới cấp ${level + 1}`} />
      </dd>
    </div>
  );
}

/** Thanh trên cùng của mọi màn trong game. Lối thoát luôn ở góc phải. */
export function GameBar({
  title,
  lead,
  back,
  mark,
  floating = false,
  children,
}: {
  /** Tên màn; màn mở đầu dùng logo của game. */
  title: ReactNode;
  lead?: ReactNode;
  back?: { to: string; label: string; state?: unknown };
  mark?: ReactNode;
  /** Các mảnh rời nổi trên cảnh, cho bản đồ thế giới. */
  floating?: boolean;
  /** Thêm ô vào dãy XP, sao, xu. */
  children?: ReactNode;
}) {
  const full = useFullScreen();
  const sound = useSound();
  const wallet = useWallet();
  const session = useSession();
  const user = session.status === "user" ? session.user : undefined;
  return (
    <header className="tq-game-thanh" data-noi={floating || undefined}>
      {back && (
        <ActionLink icon="left" to={back.to} state={back.state} aria-label={back.label}>
          <span className="max-sm:hidden">{back.label}</span>
        </ActionLink>
      )}
      <div className="tq-game-ten" data-logo={mark ? undefined : ""}>
        {mark}
        <div className="min-w-0">
          <h1>{title}</h1>
          {lead && <p>{lead}</p>}
        </div>
      </div>
      <div className="tq-game-so">
        {user && (
          <span title={user.displayName}>
            <Face
              photo={user.avatar}
              color={user.student?.bugColor}
              name={user.displayName}
              size={40}
            />
          </span>
        )}
        {(wallet || children) && (
          <dl>
            {wallet && (
              <>
                <LevelPill xp={wallet.xp} />
                <Pill image={JOURNEY_ART.star} name="Sao">
                  {num(wallet.stars)}
                </Pill>
                <Pill image={JOURNEY_ART.coin} name="Xu">
                  {num(wallet.coins)}
                </Pill>
              </>
            )}
            {children}
          </dl>
        )}
      </div>
      <div className="tq-game-thoat">
        <button
          type="button"
          className="tq-nut tq-nut-tieng px-3"
          data-kieu="secondary"
          aria-pressed={sound}
          aria-label="Âm thanh"
          title={sound ? "Tắt tiếng" : "Bật tiếng"}
          onClick={() => setSound(!sound)}
        >
          <ActionIcon name="speaker" />
        </button>
        {canFullScreen() && (
          <button
            type="button"
            className="tq-nut px-3 max-sm:hidden"
            data-kieu="secondary"
            aria-pressed={full}
            aria-label="Toàn màn hình"
            title={full ? "Thu nhỏ" : "Toàn màn hình"}
            onClick={full ? leaveFullScreen : enterFullScreen}
          >
            <Icon name="expand" />
          </button>
        )}
        <ActionLink icon="close" to="/" aria-label="Thoát game" className="max-sm:px-3">
          <span className="max-sm:hidden">Thoát game</span>
        </ActionLink>
      </div>
    </header>
  );
}
