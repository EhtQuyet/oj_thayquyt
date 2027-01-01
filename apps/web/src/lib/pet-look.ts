import {
  DAILY_TASKS,
  type DailyTask,
  type PetFood,
  type PetItem,
  type PetSlot,
  type PetSpecies,
  stageOf,
} from "@thayquyt/contracts";
import { PET_ART } from "@thayquyt/ui";

export const SPECIES_NAMES: Record<PetSpecies, string> = {
  cat: "Mèo",
  fox: "Cáo",
  rabbit: "Thỏ",
  panda: "Gấu trúc",
  penguin: "Cánh cụt",
  dragon: "Rồng con",
};
export const STAGE_NAMES = ["Quả trứng", "Mới nở", "Đang lớn", "Trưởng thành"] as const;
export const petImage = (pet: { species: PetSpecies; growth: number }) =>
  PET_ART[pet.species][stageOf(pet.growth)] ?? PET_ART[pet.species][0];

export const FOOD_NAMES: Record<PetFood, string> = {
  tangerine: "Quả quýt",
  milk: "Hộp sữa",
  basket: "Giỏ quýt",
};
export const ITEM_NAMES: Record<PetItem, string> = {
  garden: "Đồng cỏ",
  forest: "Rừng Hình Khối",
  library: "Thư viện Ngôn Từ",
  city: "Thành phố Giao Tiếp",
  lab: "Thành phố Dữ Liệu",
  blossom: "Cây quýt ra hoa",
  tree: "Cây quýt sai quả",
  books: "Chồng sách",
  cup: "Cúp vàng",
  ball: "Quả bóng",
  blocks: "Khối ghép",
};
export const SLOT_NAMES: Record<PetSlot, string> = {
  scene: "Cảnh",
  left: "Cây bên trái",
  right: "Đồ bên phải",
  toy: "Đồ chơi",
};
/** Tên nhiệm vụ và chỗ bấm để đi làm. */
export const TASKS: Record<DailyTask, { name: string; go: string; to: string }> = {
  level: { name: "Qua một ải", go: "Tới bản đồ", to: "/hanh-trinh" },
  clean: {
    name: `Đúng ngay lần đầu ${DAILY_TASKS.clean.need} câu trong ải`,
    go: "Tới bản đồ",
    to: "/hanh-trinh",
  },
  study: { name: "Học một bài hoặc chơi một ván ở trang môn học", go: "Chọn môn", to: "/" },
};
