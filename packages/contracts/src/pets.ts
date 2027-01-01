import { z } from "zod";
import { text } from "./fields.ts";

/** Các loài thú cưng. Mỗi em có mỗi loài nhiều nhất một bạn. */
export const PET_SPECIES = ["cat", "fox", "rabbit", "panda", "penguin", "dragon"] as const;
export const petSpeciesSchema = z.enum(PET_SPECIES);
export type PetSpecies = z.infer<typeof petSpeciesSchema>;
/** Trứng đầu tiên được tặng, từ quả thứ hai thì mua bằng xu. */
export const EGG_PRICE = 150;

/** Điểm lớn cần có để tới từng tuổi: trứng, mới nở, lớn hơn, trưởng thành. */
export const PET_STAGES = [0, 20, 100, 300] as const;
export const PET_GROWN = 300;
export const stageOf = (growth: number) => PET_STAGES.filter((need) => growth >= need).length - 1;

/** Trứng thì chưa ăn được: trứng nở nhờ nhiệm vụ trong ngày, tức là nhờ em học. */
export const PET_FOODS = {
  tangerine: { price: 5, growth: 5 },
  milk: { price: 15, growth: 16 },
  basket: { price: 40, growth: 45 },
} as const;
export const petFoodSchema = z.enum(["tangerine", "milk", "basket"]);
export type PetFood = z.infer<typeof petFoodSchema>;

/** Mỗi chỗ trong nhà bày được một món. */
export type PetSlot = "scene" | "left" | "right" | "toy";
export const petItemSchema = z.enum([
  "garden",
  "forest",
  "library",
  "city",
  "lab",
  "blossom",
  "tree",
  "books",
  "cup",
  "ball",
  "blocks",
]);
export type PetItem = z.infer<typeof petItemSchema>;
export const PET_ITEMS: Record<PetItem, { slot: PetSlot; price: number }> = {
  // Cảnh có sẵn, ai cũng có.
  garden: { slot: "scene", price: 0 },
  forest: { slot: "scene", price: 120 },
  library: { slot: "scene", price: 120 },
  city: { slot: "scene", price: 120 },
  lab: { slot: "scene", price: 120 },
  blossom: { slot: "left", price: 40 },
  tree: { slot: "left", price: 80 },
  books: { slot: "right", price: 40 },
  cup: { slot: "right", price: 80 },
  ball: { slot: "toy", price: 20 },
  blocks: { slot: "toy", price: 30 },
};

/** Ba nhiệm vụ mỗi ngày: qua một ải, đúng ngay lần đầu vài câu, học một bài ngoài game. */
export const DAILY_TASKS = {
  level: { need: 1, coins: 10 },
  clean: { need: 5, coins: 10 },
  study: { need: 1, coins: 10 },
} as const;
export const dailyTaskSchema = z.enum(["level", "clean", "study"]);
export type DailyTask = z.infer<typeof dailyTaskSchema>;
/** Xong một nhiệm vụ thì bạn đang đi cùng em cũng lớn thêm. */
export const TASK_GROWTH = 10;

export const petNameSchema = text(20);
export const petSchema = z.object({
  id: z.uuid(),
  species: petSpeciesSchema,
  name: z.string(),
  growth: z.number().int(),
  active: z.boolean(),
});
export type Pet = z.infer<typeof petSchema>;

export const petHomeSchema = z.object({
  coins: z.number().int(),
  pets: z.array(petSchema),
  items: z.array(z.object({ item: petItemSchema, placed: z.boolean() })),
  tasks: z.array(z.object({ task: dailyTaskSchema, done: z.number().int(), claimed: z.boolean() })),
  /** Em nghỉ mấy ngày thì bạn ấy ngủ. Ngủ thôi, không đói và không nhỏ lại. */
  asleep: z.boolean(),
});
export type PetHome = z.infer<typeof petHomeSchema>;
export const petHomeResponseSchema = z.object({ data: petHomeSchema });

export const adoptPetInputSchema = z.object({ species: petSpeciesSchema, name: petNameSchema });
export const feedPetInputSchema = z.object({ food: petFoodSchema });
export const buyPetItemInputSchema = z.object({ item: petItemSchema });
export const placePetItemInputSchema = z.object({ item: petItemSchema, placed: z.boolean() });
export const petTaskInputSchema = z.object({ task: dailyTaskSchema });
export const savePetInputSchema = z.object({
  id: z.uuid(),
  name: petNameSchema,
  active: z.boolean(),
});

/** Cấp của em, tính từ tổng XP: cấp 2 cần 50, cấp 3 cần 150, cấp 4 cần 300, càng cao càng xa. */
const xpFor = (level: number) => 25 * level * (level - 1);
export function levelOf(xp: number) {
  let level = 1;
  while (xp >= xpFor(level + 1)) level++;
  return { level, from: xpFor(level), to: xpFor(level + 1) };
}
