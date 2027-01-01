import catEgg from "./hinh/thu-cung/meo-trung.webp";
import catBaby from "./hinh/thu-cung/meo-be.webp";
import catYoung from "./hinh/thu-cung/meo-nho.webp";
import catGrown from "./hinh/thu-cung/meo-lon.webp";
import foxEgg from "./hinh/thu-cung/cao-trung.webp";
import foxBaby from "./hinh/thu-cung/cao-be.webp";
import foxYoung from "./hinh/thu-cung/cao-nho.webp";
import foxGrown from "./hinh/thu-cung/cao-lon.webp";
import rabbitEgg from "./hinh/thu-cung/tho-trung.webp";
import rabbitBaby from "./hinh/thu-cung/tho-be.webp";
import rabbitYoung from "./hinh/thu-cung/tho-nho.webp";
import rabbitGrown from "./hinh/thu-cung/tho-lon.webp";
import pandaEgg from "./hinh/thu-cung/gau-truc-trung.webp";
import pandaBaby from "./hinh/thu-cung/gau-truc-be.webp";
import pandaYoung from "./hinh/thu-cung/gau-truc-nho.webp";
import pandaGrown from "./hinh/thu-cung/gau-truc-lon.webp";
import penguinEgg from "./hinh/thu-cung/canh-cut-trung.webp";
import penguinBaby from "./hinh/thu-cung/canh-cut-be.webp";
import penguinYoung from "./hinh/thu-cung/canh-cut-nho.webp";
import penguinGrown from "./hinh/thu-cung/canh-cut-lon.webp";
import dragonEgg from "./hinh/thu-cung/rong-trung.webp";
import dragonBaby from "./hinh/thu-cung/rong-be.webp";
import dragonYoung from "./hinh/thu-cung/rong-nho.webp";
import dragonGrown from "./hinh/thu-cung/rong-lon.webp";
import tree from "./hinh/game/cay-7-qua-chin.webp";
import blossom from "./hinh/game/cay-5-hoa.webp";
import ball from "./hinh/game/hang-bong.webp";
import milk from "./hinh/game/hang-sua.webp";
import fruit from "./hinh/game/qua-quyt.webp";
import garden from "./hinh/hanh-trinh/nen-thang.webp";
import books from "./hinh/chong-sach.webp";
import cup from "./hinh/cup.webp";
import basket from "./hinh/gio-qua.webp";
import blocks from "./hinh/khoi-ghep.webp";
import city from "./hinh/hanh-trinh/nen-anh.webp";
import lab from "./hinh/hanh-trinh/nen-tin.webp";
import forest from "./hinh/hanh-trinh/nen-toan.webp";
import library from "./hinh/hanh-trinh/nen-van.webp";

/** Mỗi loài bốn hình: trứng, mới nở, lớn hơn, trưởng thành. Khớp PET_SPECIES trong contracts. */
export const PET_ART = {
  cat: [catEgg, catBaby, catYoung, catGrown],
  fox: [foxEgg, foxBaby, foxYoung, foxGrown],
  rabbit: [rabbitEgg, rabbitBaby, rabbitYoung, rabbitGrown],
  panda: [pandaEgg, pandaBaby, pandaYoung, pandaGrown],
  penguin: [penguinEgg, penguinBaby, penguinYoung, penguinGrown],
  dragon: [dragonEgg, dragonBaby, dragonYoung, dragonGrown],
} as const;
export const FOOD_ART = { tangerine: fruit, milk, basket } as const;
/** Cảnh nền và đồ bày trong nhà thú cưng. Khớp PET_ITEMS trong contracts. */
export const PET_ITEM_ART = {
  garden,
  forest,
  library,
  city,
  lab,
  blossom,
  tree,
  books,
  cup,
  ball,
  blocks,
} as const;
