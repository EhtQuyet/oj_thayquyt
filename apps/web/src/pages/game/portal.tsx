import { JOURNEY_ART } from "@thayquyt/ui";
import { Link } from "react-router";
import { WORLD_PATH } from "../../lib/subjects.ts";

/** Cổng vào game ở màn chọn môn. */
export function GamePortal() {
  return (
    <section className="tq-cong-game" aria-labelledby="cong-game">
      <img src={JOURNEY_ART.worldSmall} alt="" width={1280} height={720} />
      <img src={JOURNEY_ART.quytWalk} alt="" width={150} height={150} />
      <h2 id="cong-game">
        <img
          src={JOURNEY_ART.logo}
          alt="Hành trình chinh phục kiến thức"
          width={800}
          height={265}
        />
      </h2>
      <div>
        <p>Vượt ải ở sáu vùng đất, lấy sao và tinh thể</p>
        <Link to={WORLD_PATH} className="tq-nut tq-phu-dong" data-kieu="primary">
          Vào game
        </Link>
      </div>
    </section>
  );
}
