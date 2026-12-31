import { z } from "zod";
import { id } from "./fields.ts";
import { subjectSchema } from "./subjects.ts";

/**
 * Trò chơi học tập cho tiểu học: hái quả mang đáp số đúng, lật thẻ tìm cặp, đưa ếch tới đúng số trên
 * tia số, bán hàng trả lại tiền, và xếp mảnh kín khung.
 */
export const gameKindSchema = z.enum(["catch", "frog", "pairs", "shop", "tiles"]);
export type GameKind = z.infer<typeof gameKindSchema>;
export const GAME_GRADES = [1, 2, 3, 4, 5] as const;
/** Số câu của một ván hái quýt, số cặp của một ván lật thẻ. */
export const CATCH_ITEMS = 10;
export const CATCH_CHOICES = 4;
export const PAIR_ITEMS = 6;
export const FROG_ITEMS = 8;
export const SHOP_ITEMS = 6;
export const TILES_ITEMS = 3;
/** Số tấm ván trên cầu; hơn nữa thì trên điện thoại quá bé để chạm. */
export const FROG_PADS = 6;

/** Số việc học để một cây quýt lớn từ hạt tới lúc chín quả. */
export const TREE_STEPS = 10;
/** Mỗi ngày chỉ chừng này ván được tính nước tưới, để chơi vừa phải. */
export const GAMES_WATER_PER_DAY = 3;

export const shapeSchema = z.enum([
  "square",
  "rectangle",
  "circle",
  "triangle",
  "cube",
  "box",
  "cylinder",
  "sphere",
  "segment",
  "curve",
  "polyline",
  "quadrilateral",
  "rhombus",
  "parallelogram",
  "right-angle",
  "acute-angle",
  "obtuse-angle",
  "straight-angle",
]);
export type Shape = z.infer<typeof shapeSchema>;

/** Phần chung của mọi câu có đúng sai, đủ để máy chủ chấm lại. */
const askedSchema = z.object({
  id,
  topic: z.string(),
  text: z.string(),
  answer: z.string(),
  /** Cách nghĩ, hiện ra khi chọn nhầm. */
  hint: z.string(),
  /** Câu kèm đáp án, để đọc lại sau ván. */
  recap: z.string(),
});
export type AskedItem = z.infer<typeof askedSchema>;
export const askedItemsSchema = z.array(askedSchema);

export const catchItemSchema = askedSchema.extend({
  choices: z.array(z.string()).length(CATCH_CHOICES),
});
export type CatchItem = z.infer<typeof catchItemSchema>;
export const pairItemSchema = z.object({
  id,
  topic: z.string(),
  left: z.string(),
  right: z.string(),
  /** Có hình thì thẻ bên trái vẽ hình, `left` là lời tả cho trình đọc màn hình. */
  shape: shapeSchema.optional(),
});
export type PairItem = z.infer<typeof pairItemSchema>;

export const frogItemSchema = askedSchema.extend({
  /** Số trên từng tấm ván, từ trái sang phải. */
  pads: z.array(z.string()).length(FROG_PADS),
  /** Các tấm ván có hiện số. */
  shown: z.array(z.number().int()),
  /** Tấm ván ếch đứng lúc đầu. */
  start: z.number().int(),
});
export type FrogItem = z.infer<typeof frogItemSchema>;

export const goodKindSchema = z.enum([
  "notebook",
  "pencil",
  "candy",
  "milk",
  "ball",
  "ruler",
  "book",
  "bag",
]);
export type GoodKind = z.infer<typeof goodKindSchema>;
const goodSchema = z.object({
  kind: goodKindSchema,
  name: z.string(),
  price: z.number().int(),
  count: z.number().int(),
});
export type Good = z.infer<typeof goodSchema>;
export const shopItemSchema = askedSchema.extend({
  goods: z.array(goodSchema),
  /** Tiền khách đưa; null khi em gom đủ tiền hàng. */
  paid: z.number().int().nullable(),
  /** Các mệnh giá trong ngăn kéo. */
  notes: z.array(z.number().int()),
});
export type ShopItem = z.infer<typeof shopItemSchema>;

const cell = z.tuple([z.number().int(), z.number().int()]);
const tilePieceSchema = z.object({
  name: z.string(),
  /** Chỗ của ô đầu tiên trong một cách xếp đúng, dùng khi em cần gợi ý. */
  x: z.number().int(),
  y: z.number().int(),
  /** Các ô của mảnh, tính từ ô đầu tiên. */
  cells: z.array(cell),
});
export type TilePiece = z.infer<typeof tilePieceSchema>;
export const tilesItemSchema = askedSchema.extend({
  width: z.number().int(),
  height: z.number().int(),
  pieces: z.array(tilePieceSchema),
  /** Đáp án để chọn sau khi xếp kín khung. */
  choices: z.array(z.string()),
});
export type TilesItem = z.infer<typeof tilesItemSchema>;

/** "12 500": từ năm chữ số trở lên thì tách nhóm như sách giáo khoa, không ngắt dòng ở giữa. */
export const showNumber = (n: number) =>
  Math.abs(n) >= 10_000 ? String(n).replace(/\B(?=(\d{3})+$)/g, "\u00a0") : String(n);

const grade = z.number().int().min(1).max(5);
export const startGameBodySchema = z.object({
  game: gameKindSchema,
  subject: subjectSchema,
  grade,
  /** null: trộn mọi chủ đề của lớp. */
  topic: z.string().max(60).nullable(),
});
export type StartGameBody = z.infer<typeof startGameBodySchema>;
export const gameRoundSchema = z.discriminatedUnion("game", [
  z.object({ id, game: z.literal("catch"), items: z.array(catchItemSchema) }),
  z.object({ id, game: z.literal("pairs"), items: z.array(pairItemSchema) }),
  z.object({ id, game: z.literal("frog"), items: z.array(frogItemSchema) }),
  z.object({ id, game: z.literal("shop"), items: z.array(shopItemSchema) }),
  z.object({ id, game: z.literal("tiles"), items: z.array(tilesItemSchema) }),
]);
export type GameRound = z.infer<typeof gameRoundSchema>;
export type RoundOf<K extends GameKind> = Extract<GameRound, { game: K }>;
export const gameRoundResponseSchema = z.object({ data: gameRoundSchema });

export const finishGameBodySchema = z.object({
  /** Lần chọn đầu tiên của từng câu, theo mã câu. Lật thẻ thì để trống. */
  answers: z.record(id, z.string().max(40)),
});
export type FinishGameBody = z.infer<typeof finishGameBodySchema>;
export const finishGameInputSchema = finishGameBodySchema.extend({ id });

export const gardenSchema = z.object({
  /** Số cây đã chín quả. */
  trees: z.number().int(),
  /** Cây đang trồng lớn tới đâu, từ 0 tới TREE_STEPS - 1. */
  step: z.number().int().min(0),
  /** Số lần tưới hôm nay. */
  today: z.number().int(),
  /** Số ván hôm nay còn được tính nước tưới. */
  gamesLeft: z.number().int(),
});
export type Garden = z.infer<typeof gardenSchema>;
export const gardenOf = (waterings: number, today: number, gamesToday: number): Garden => ({
  trees: Math.floor(waterings / TREE_STEPS),
  step: waterings % TREE_STEPS,
  today,
  gamesLeft: Math.max(0, GAMES_WATER_PER_DAY - gamesToday),
});

export const finishedGameSchema = z.object({
  /** Số câu đúng ngay lần đầu; null với trò không tính đúng sai. */
  right: z.number().int().nullable(),
  /** Ván này có tưới thêm nước cho cây không. */
  watered: z.boolean(),
  garden: gardenSchema,
});
export type FinishedGame = z.infer<typeof finishedGameSchema>;
export const finishedGameResponseSchema = z.object({ data: finishedGameSchema });

export const gamesQuerySchema = z.object({ subject: subjectSchema });
export const gamesSchema = z.object({
  /** Lớp nên mở sẵn: lớp vừa chơi, không có thì lớp trong hồ sơ. */
  grade,
  /** Chủ đề chơi được theo từng lớp. Rỗng: trò đó chưa có câu nào cho lớp này. */
  grades: z.array(z.object({ grade, topics: z.record(gameKindSchema, z.array(z.string())) })),
  garden: gardenSchema,
});
export type Games = z.infer<typeof gamesSchema>;
export const gamesResponseSchema = z.object({ data: gamesSchema });
