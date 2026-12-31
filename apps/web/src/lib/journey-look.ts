import { type JourneyRegionCode, regionOf, type Subject } from "@thayquyt/contracts";
import { REGION_ART, ROAD_ART } from "@thayquyt/ui";
import { subjectName } from "./subjects.ts";

const lookOf = (code: JourneyRegionCode) => REGION_ART[code];
/** Hình của vùng đất mà môn này nằm trong đó. */
export function journeyLook(subject: Subject) {
  const region = regionOf(subject);
  const { guardian, crystal, scene } = lookOf(region.code);
  return {
    region,
    guardian,
    crystal,
    background: scene,
    road: ROAD_ART[region.code],
    crystalName: `tinh thể ${subjectName(subject)}`,
  };
}
export const regionArt = lookOf;
