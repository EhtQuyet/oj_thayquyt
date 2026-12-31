import { MAX_STARS } from "@thayquyt/contracts";
import { JOURNEY_ART } from "@thayquyt/ui";

export function Stars({ count, size = 24 }: { count: number; size?: number }) {
  return (
    <span className="tq-hang-sao">
      {Array.from({ length: MAX_STARS }, (_, i) => (
        <img
          key={i}
          src={i < count ? JOURNEY_ART.star : JOURNEY_ART.starEmpty}
          alt=""
          width={size}
          height={size}
        />
      ))}
      <span className="sr-only">
        {count} trên {MAX_STARS} sao
      </span>
    </span>
  );
}
