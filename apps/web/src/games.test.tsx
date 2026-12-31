import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { calls, fail, ok, open, press, session, uid } from "./testing.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const student = { "POST /auth/refresh": () => session("student") };
const garden = { trees: 1, step: 4, today: 1, gamesLeft: 2 };
const TOPIC = "Cộng, trừ trong phạm vi 10";
const list = {
  grade: 1,
  grades: [1, 2, 3, 4, 5].map((grade) => ({
    grade,
    topics: {
      catch: grade === 1 ? [TOPIC, "Các số đến 10"] : [],
      frog: [],
      pairs: grade === 1 ? [TOPIC] : [],
      shop: grade === 2 ? ["Cộng, trừ trong phạm vi 1000"] : [],
      tiles: [],
    },
  })),
  garden,
};
const round = {
  id: uid(50),
  game: "catch",
  items: [
    { n: 51, text: "4 + 3", answer: "7", choices: ["6", "7", "8", "9"] },
    { n: 52, text: "9 − 4", answer: "5", choices: ["5", "4", "6", "3"] },
  ].map(({ n, ...item }) => ({
    id: uid(n),
    topic: TOPIC,
    hint: "Đếm thêm 3 từ 4.",
    recap: `${item.text} = ${item.answer}`,
    ...item,
  })),
};

test("trang trò chơi: thấy vườn, chọn trò và chủ đề rồi vào chơi; lớp trống thì nói rõ", async () => {
  const router = await open("/toan/tro-choi", {
    ...student,
    "GET /me/games?subject=math": () => ok(list),
    "POST /me/games": () => ok(round),
  });
  expect(await screen.findByText(/1 cây đã chín quả.*thêm 6 lần tưới/)).toBeDefined();
  expect(screen.queryByRole("link", { name: "Chơi Cửa hàng của Quýt" })).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "Chơi Hái quýt" }));
  await screen.findByRole("button", { name: "Quả 7" });
  fireEvent.change(await screen.findByLabelText("Chủ đề"), { target: { value: TOPIC } });
  await waitFor(() => expect(calls.filter((c) => c.route === "POST /me/games")).toHaveLength(2));
  expect(calls.at(-1)).toEqual({
    route: "POST /me/games",
    body: { game: "catch", subject: "math", grade: 1, topic: TOPIC },
  });
  await router.navigate("/toan/tro-choi?lop=4");
  expect(await screen.findByText(/Lớp 4 chưa có trò nào/)).toBeDefined();
});

test("hái quýt: hứng nhầm có gợi ý, gửi lần chọn đầu, gửi hỏng thì gửi lại được", async () => {
  let sends = 0;
  await open("/toan/tro-choi/hai-quyt?lop=1", {
    ...student,
    "POST /me/games": () => ok(round),
    [`POST /me/games/${uid(50)}/finish`]: () =>
      ++sends === 1
        ? fail(503, "SERVICE_UNAVAILABLE", "Hệ thống bận")
        : ok({ right: 1, watered: true, garden }),
  });
  fireEvent.click(await screen.findByRole("button", { name: "Quả 6" }));
  expect(await screen.findByText("6 chưa đúng. Đếm thêm 3 từ 4.")).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Quả 6" }));
  // Phím số 2 là quả thứ hai.
  fireEvent.keyDown(screen.getByRole("button", { name: "Quả 7" }), { key: "2" });
  expect(await screen.findByText("Đúng rồi, đáp số là 7.")).toBeDefined();
  fireEvent.click(await screen.findByRole("button", { name: "Quả 5" }, { timeout: 2000 }));
  await waitFor(() => screen.getByText("Hệ thống bận"), { timeout: 3000 });
  press("Gửi lại");
  expect(await screen.findByRole("heading", { name: "Em hái đủ 2 quả" })).toBeDefined();
  expect(calls.at(-1)?.body).toEqual({ answers: { [uid(51)]: "6", [uid(52)]: "5" } });
  expect(screen.getByText("4 + 3 = 7")).toBeDefined();
  expect(screen.queryByText("9 − 4 = 5")).toBeNull();
});

test("lật thẻ: lật lệch thì được nhắc thẻ cần tìm, ghép hết thì xong ván", async () => {
  const pair = (n: number, left: string, right: string) => ({
    id: uid(n),
    topic: "Con vật",
    left,
    right,
  });
  await open("/toan/tro-choi/lat-the?lop=1", {
    ...student,
    "POST /me/games": () =>
      ok({
        id: uid(50),
        game: "pairs",
        items: [pair(51, "con mèo", "cat"), pair(52, "con chó", "dog")],
      }),
    [`POST /me/games/${uid(50)}/finish`]: () => ok({ right: null, watered: false, garden }),
  });
  await screen.findAllByRole("button", { name: /đang úp/ });
  const down = (color: string) =>
    screen.getAllByRole("button", { name: new RegExp(`Thẻ ${color} .*đang úp`) });
  fireEvent.click(down("xanh")[0] as HTMLElement);
  const first = screen.getByRole("button", { name: /Thẻ xanh số \d+: / });
  const word = /con mèo/.test(first.getAttribute("aria-label") ?? "") ? "cat" : "dog";
  const oranges = down("cam");
  fireEvent.click(oranges[0] as HTMLElement);
  if (screen.queryByText(/Chưa khớp/)) {
    expect(screen.getByText(new RegExp(`đi với "${word}"`))).toBeDefined();
    fireEvent.click(first);
    fireEvent.click(oranges[1] as HTMLElement);
  }
  expect(screen.getByText(/^Khớp rồi/)).toBeDefined();
  fireEvent.click(down("xanh")[0] as HTMLElement);
  fireEvent.click(down("cam")[0] as HTMLElement);
  expect(
    await screen.findByRole("heading", { name: "Em ghép đủ 2 cặp" }, { timeout: 2500 }),
  ).toBeDefined();
  expect(screen.getByText(/Hôm nay cây đã đủ nước/)).toBeDefined();
});

const asked = { topic: TOPIC, hint: "Em nghĩ lại nhé.", recap: "Đáp án" };
const playing = (made: object) => ({
  ...student,
  "GET /me/games?subject=math": () => ok(list),
  "POST /me/games": () => ok(made),
  [`POST /me/games/${uid(50)}/finish`]: () => ok({ right: 0, watered: true, garden }),
});

test("ếch qua cầu: tấm ván nhầm hiện số của nó, nhảy lại đúng thì xong", async () => {
  const pads = ["10", "20", "30", "40", "50", "60"];
  const item = {
    ...asked,
    id: uid(51),
    text: "Đưa ếch tới 40",
    answer: "40",
    pads,
    shown: [0, 5],
    start: 0,
  };
  await open(
    "/toan/tro-choi/ech-qua-cau?lop=2",
    playing({ id: uid(50), game: "frog", items: [item] }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Tấm ván thứ 3, chưa ghi số" }));
  expect(await screen.findByText("Tấm ván này là 30. Em nghĩ lại nhé.")).toBeDefined();
  press("Tấm ván thứ 4, chưa ghi số");
  await screen.findByRole("heading", { name: "Ếch nhảy đúng 1 chặng" }, { timeout: 4000 });
  expect(calls.at(-1)?.body).toEqual({ answers: { [uid(51)]: "30" } });
});

test("cửa hàng: đưa thiếu thì được báo thiếu bao nhiêu, thêm tờ tiền cho đủ", async () => {
  const goods = [{ kind: "milk", name: "hộp sữa", price: 7000, count: 1 }];
  const item = {
    ...asked,
    id: uid(51),
    text: "Thối lại",
    answer: "3000",
    goods,
    paid: 10_000,
    notes: [1000, 2000],
  };
  await open(
    "/toan/tro-choi/cua-hang?lop=3",
    playing({ id: uid(50), game: "shop", items: [item] }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Đặt tờ 2000 đồng" }));
  press("Đưa tiền");
  expect(await screen.findByText(/còn thiếu 1000 đồng/)).toBeDefined();
  press("Đặt tờ 1000 đồng");
  press("Đưa tiền");
  await screen.findByRole("heading", { name: "Em bán xong cho 1 khách" }, { timeout: 4000 });
  expect(calls.at(-1)?.body).toEqual({ answers: { [uid(51)]: "2000" } });
});

test("xếp hình: chạm để đặt, không vừa thì nhắc, kín khung mới hỏi", async () => {
  const two = [
    [0, 0],
    [1, 0],
  ];
  const pieces = [
    { name: "A", x: 0, y: 0, cells: two },
    { name: "B", x: 0, y: 1, cells: two },
  ];
  const item = {
    ...asked,
    id: uid(51),
    text: "Cả khung có mấy ô?",
    answer: "4",
    choices: ["4", "3", "5", "6"],
    width: 2,
    height: 2,
    pieces,
  };
  await open(
    "/toan/tro-choi/xep-hinh?lop=2",
    playing({ id: uid(50), game: "tiles", items: [item] }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Mảnh A, 2 ô" }));
  press("Hàng 1, ô 2, trống");
  expect(screen.getByText(/không vừa mảnh A/)).toBeDefined();
  press("Hàng 2, ô 1, trống");
  // Gợi ý đặt mảnh A về đúng chỗ rồi tới mảnh B.
  press("Đặt giúp một mảnh");
  press("Đặt giúp một mảnh");
  expect(screen.getByRole("heading", { name: "Cả khung có mấy ô?" })).toBeDefined();
  press("4");
  await screen.findByRole("heading", { name: "Em xếp kín 1 khung" }, { timeout: 4000 });
});
