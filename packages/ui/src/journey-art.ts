import levelLocked from "./hinh/hanh-trinh/ai-khoa.webp";
import levelOpen from "./hinh/hanh-trinh/ai-mo.webp";
import levelBoss from "./hinh/hanh-trinh/ai-than.webp";
import levelDone from "./hinh/hanh-trinh/ai-xong.webp";
import gateClosed from "./hinh/hanh-trinh/cong-dong.webp";
import gateOpen from "./hinh/hanh-trinh/cong-mo.webp";
import quytWalk from "./hinh/hanh-trinh/quyt-di.webp";
import quytStand from "./hinh/hanh-trinh/quyt-dung.webp";
import quytThink from "./hinh/hanh-trinh/quyt-nghi.webp";
import quytWin from "./hinh/hanh-trinh/quyt-thang.webp";
import starEmpty from "./hinh/hanh-trinh/sao-trong.webp";
import star from "./hinh/hanh-trinh/sao.webp";
import guardianMath from "./hinh/hanh-trinh/than-toan.webp";
import crystalMath from "./hinh/hanh-trinh/tinh-the-toan.webp";
import sceneMath from "./hinh/hanh-trinh/nen-toan.webp";
import coin from "./hinh/hanh-trinh/xu.webp";
import padlock from "./hinh/hanh-trinh/khoa-nho.webp";
import logo from "./hinh/hanh-trinh/logo-game.webp";
import worldSmall from "./hinh/hanh-trinh/the-gioi-nho.webp";
import mapEnglish from "./hinh/hanh-trinh/duong-anh.webp";
import mapLiterature from "./hinh/hanh-trinh/duong-van.webp";
import mapScience from "./hinh/hanh-trinh/duong-khtn.webp";
import mapHistory from "./hinh/hanh-trinh/duong-su-dia.webp";
import mapCoding from "./hinh/hanh-trinh/duong-tin.webp";
import mapMath from "./hinh/hanh-trinh/duong-toan.webp";
import sceneBoss from "./hinh/hanh-trinh/nen-than.webp";
import sceneWin from "./hinh/hanh-trinh/nen-thang.webp";
import world from "./hinh/hanh-trinh/the-gioi.webp";
import crystalEnglish from "./hinh/hanh-trinh/tinh-the-anh.webp";
import guardianEnglish from "./hinh/hanh-trinh/than-anh.webp";
import sceneEnglish from "./hinh/hanh-trinh/nen-anh.webp";
import crystalLiterature from "./hinh/hanh-trinh/tinh-the-van.webp";
import guardianLiterature from "./hinh/hanh-trinh/than-van.webp";
import sceneLiterature from "./hinh/hanh-trinh/nen-van.webp";
import crystalScience from "./hinh/hanh-trinh/tinh-the-khtn.webp";
import guardianScience from "./hinh/hanh-trinh/than-khtn.webp";
import sceneScience from "./hinh/hanh-trinh/nen-khtn.webp";
import crystalHistory from "./hinh/hanh-trinh/tinh-the-su-dia.webp";
import guardianHistory from "./hinh/hanh-trinh/than-su-dia.webp";
import sceneHistory from "./hinh/hanh-trinh/nen-su-dia.webp";
import crystalCoding from "./hinh/hanh-trinh/tinh-the-tin.webp";
import guardianCoding from "./hinh/hanh-trinh/than-tin.webp";
import sceneCoding from "./hinh/hanh-trinh/nen-tin.webp";

/** Hình của hành trình, chủ dự án thiết kế. */
export const JOURNEY_ART = {
  levelLocked,
  levelOpen,
  levelBoss,
  levelDone,
  gateClosed,
  gateOpen,
  quytWalk,
  quytStand,
  quytThink,
  quytWin,
  starEmpty,
  star,
  coin,
  padlock,
  world,
  /** Bản nhỏ của bản đồ thế giới, cho cổng vào ở màn chọn môn. */
  worldSmall,
  logo,
  sceneBoss,
  sceneWin,
} as const;

/** Mỗi vùng đất có cảnh, Thần Hộ Môn và tinh thể riêng. */
export const REGION_ART = {
  math: { guardian: guardianMath, crystal: crystalMath, scene: sceneMath },
  english: { guardian: guardianEnglish, crystal: crystalEnglish, scene: sceneEnglish },
  literature: { guardian: guardianLiterature, crystal: crystalLiterature, scene: sceneLiterature },
  science: { guardian: guardianScience, crystal: crystalScience, scene: sceneScience },
  history: { guardian: guardianHistory, crystal: crystalHistory, scene: sceneHistory },
  coding: { guardian: guardianCoding, crystal: crystalCoding, scene: sceneCoding },
} as const;

/** Con đường vẽ sẵn của mỗi vùng, khung 3:1, cùng một bố cục nên dùng chung chỗ đặt mốc. */
export const ROAD_ART: Record<keyof typeof REGION_ART, string> = {
  math: mapMath,
  english: mapEnglish,
  literature: mapLiterature,
  science: mapScience,
  history: mapHistory,
  coding: mapCoding,
};
/** Tâm từng khoảng đất trống trên ảnh, theo phần trăm. Chặng khác số ải thì con đường vẽ bằng code. */
export const ROAD_SPOTS: readonly (readonly [number, number])[] = [
  [10.4, 61.8],
  [25.5, 41.5],
  [41.5, 62],
  [56.8, 41],
  [72.2, 62],
  [88.4, 41],
];
