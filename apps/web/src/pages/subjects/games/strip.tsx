import type { Subject } from "@thayquyt/contracts";
import { GAME_ART } from "@thayquyt/ui";
import { useCallback } from "react";
import { games } from "../../../lib/library.ts";
import { useSession } from "../../../lib/session.ts";
import { gamesPath } from "../../../lib/subjects.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { PrimaryLink } from "../../../primary-link.tsx";
import { useGrade } from "../../../subject-fields.tsx";
import { hasGames } from "./index.tsx";

/** Lối vào trò chơi: hiện với học sinh tiểu học, giáo viên, và ai đang lọc lớp 1 đến lớp 5. */
export function GameStrip({ subject }: { subject: Subject }) {
  const session = useSession();
  const grade = useGrade();
  if (session.status !== "user") return null;
  const { student } = session.user;
  const small = grade !== null && grade <= 5;
  if (student && student.educationLevel.code !== "tieu-hoc" && !small) return null;
  return <Strip subject={subject} />;
}

function Strip({ subject }: { subject: Subject }) {
  const load = useCallback(() => games.list(subject), [subject]);
  const { state } = useLoad(load);
  if (state.status !== "ready" || !hasGames(state.data)) return null;
  const { trees } = state.data.garden;
  return (
    <section aria-label="Trò chơi" className="tq-dai-choi">
      <img src={GAME_ART.quytCheer} alt="" width={88} height={88} />
      <div className="min-w-0 flex-1 basis-56">
        <h2 className="text-xl">Học mà chơi, lớp 1 đến lớp 5</h2>
        <p>
          Hái quýt, giúp ếch qua cầu, bán hàng, xếp hình và trồng vườn quýt.
          {trees > 0 && ` Vườn của em có ${trees} cây chín quả.`}
        </p>
      </div>
      <PrimaryLink to={gamesPath(subject)}>Vào chơi</PrimaryLink>
    </section>
  );
}
