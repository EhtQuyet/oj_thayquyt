import { expect, test as it } from "vitest";
import {
  countBlocks,
  packProject,
  projectProblem,
  projectText,
  projectTokens,
  runProject,
} from "./index.ts";
import {
  add,
  answer,
  ask,
  b,
  call,
  change,
  flag,
  forever,
  math,
  project,
  repeat,
  say,
  set,
  test,
  v,
  when,
} from "./testing.ts";

const run = (source: string, input = "", options: Partial<Parameters<typeof runProject>[1]> = {}) =>
  runProject(source, { input, askBy: "word", timeLimitMs: 1000, memoryLimitMb: 64, ...options });
const outputOf = async (...args: Parameters<typeof run>) => {
  const result = await run(...args);
  expect(result).toMatchObject({ outcome: "OK", message: "" });
  return result.output;
};
const of = (key: string, name: string) => ({ [key]: name });

const sum = project([flag(ask(), set("a", answer()), ask(), say(math("add", v("a"), answer())))]);

it("mỗi lần hỏi nhận một số, dù các số cùng dòng hay khác dòng", async () => {
  expect(await outputOf(sum, "3 5\n")).toBe("8\n");
  expect(await outputOf(sum, "3\r\n5")).toBe("8\n");
});

it("hỏi theo dòng thì nhận nguyên cả câu", async () => {
  const greet = project([
    flag(ask(), say(b("operator_join", { STRING1: "Chào ", STRING2: answer() }))),
  ]);
  expect(await outputOf(greet, "Lê Bảo Trân\n", { askBy: "line" })).toBe("Chào Lê Bảo Trân\n");
  expect(await outputOf(greet, "Lê Bảo Trân\n")).toBe("Chào Lê\n");
});

it("hỏi quá số dữ liệu thì dừng và nói rõ lý do", async () => {
  expect(await run(sum, "3")).toMatchObject({
    outcome: "RUNTIME_ERROR",
    message: "Dự án hỏi nhiều hơn số dữ liệu đã cho (1).",
  });
  expect(await run(sum)).toMatchObject({ outcome: "RUNTIME_ERROR" });
});

it("so sánh và tính toán theo quy tắc của Scratch", async () => {
  const cases: [Parameters<typeof say>[0], string][] = [
    [test("equals", "Có", "cÓ"), "true"],
    [test("equals", "1.0", "1"), "true"],
    [test("lt", "9", "10"), "true"],
    [test("lt", "chín", "10"), "false"],
    [test("equals", "", "0"), "false"],
    [math("mod", -7, 3), "2"],
    [math("divide", 1, 0), "Infinity"],
    [math("divide", 10, 4), "2.50"],
    [math("add", "abc", 2), "2"],
    [b("operator_round", { NUM: 2.5 }), "3"],
    [b("operator_mathop", { NUM: 90 }, of("OPERATOR", "sin")), "1"],
    [b("operator_letter_of", { LETTER: 2, STRING: "quýt" }), "u"],
    [b("operator_letter_of", { LETTER: 0, STRING: "quýt" }), ""],
    [b("operator_length", { STRING: "quýt" }), "4"],
    [b("operator_contains", { STRING1: "Quả Quýt", STRING2: "quýt" }), "true"],
    [b("operator_not", {}), "true"],
  ];
  for (const [value, expected] of cases) {
    expect(await outputOf(project([flag(say(value))]))).toBe(expected && `${expected}\n`);
  }
});

it("danh sách: thêm, chèn, thay, xoá, tìm, và số thứ tự sai thì bỏ qua", async () => {
  const L = of("LIST", "so");
  const item = (INDEX: string | number) => b("data_itemoflist", { INDEX }, L);
  const source = project(
    [
      flag(
        b("data_deletealloflist", {}, L),
        add("5", "so"),
        add("7", "so"),
        b("data_insertatlist", { ITEM: "1", INDEX: 1 }, L),
        b("data_replaceitemoflist", { ITEM: "9", INDEX: "last" }, L),
        b("data_deleteoflist", { INDEX: 10 }, L),
        say(b("operator_join", { STRING1: item(1), STRING2: item("last") })),
        say(b("data_lengthoflist", {}, L)),
        say(b("data_itemnumoflist", { ITEM: "5.0" }, L)),
        say(b("data_listcontainsitem", { ITEM: "7" }, L)),
        say(item(99)),
      ),
    ],
    { lists: { so: ["cũ"] } },
  );
  expect(await outputOf(source)).toBe("19\n3\n2\nfalse\n");
});

it("có danh sách kết quả thì chấm danh sách, và luôn bắt đầu từ trống", async () => {
  const source = (name: string) =>
    project([flag(say("Đang tính"), add(math("divide", 1, 3), name), add("hai", name))], {
      lists: { [name]: ["lần trước"] },
    });
  expect(await outputOf(source("Kết quả"))).toBe("0.3333333333333333\nhai\n");
  expect(await outputOf(source("ket_qua"))).toBe("0.3333333333333333\nhai\n");
  expect(await outputOf(source("nháp"))).toBe("Đang tính\n");
});

it("biến giữ giá trị đã lưu trong tệp, đúng như khi mở lại trên Scratch", async () => {
  const source = project([flag(change("dem", 1), say(v("dem")))], { variables: { dem: 41 } });
  expect(await outputOf(source)).toBe("42\n");
});

it("khối tự tạo: tham số riêng từng lần gọi, đệ quy và dừng đoạn này", async () => {
  const n = b("argument_reporter_string_number", {}, of("VALUE", "n"));
  const factorial = project([
    flag(set("kq", 1), call("giai thừa %s", 5), say(v("kq"))),
    {
      custom: { proccode: "giai thừa %s", params: ["n"], warp: true },
      body: [
        when(test("lt", n, 2), [b("control_stop", {}, of("STOP_OPTION", "this script"))]),
        call("giai thừa %s", math("subtract", n, 1)),
        set("kq", math("multiply", v("kq"), n)),
      ],
    },
  ]);
  expect(await outputOf(factorial)).toBe("120\n");
});

it("đệ quy sâu vẫn chạy, đệ quy không dừng thì báo hết bộ nhớ", async () => {
  const deep = (stop: number) =>
    project([
      flag(set("d", 0), call("xuống"), say(v("d"))),
      {
        custom: { proccode: "xuống", params: [] },
        body: [change("d", 1), when(test("lt", v("d"), stop), [call("xuống")])],
      },
    ]);
  expect(await outputOf(deep(20_000))).toBe("20000\n");
  expect((await run(deep(1e12), "", { timeLimitMs: 5000 })).outcome).toBe("MEMORY_LIMIT");
});

it("phát tin và đợi, đợi vài giây không tốn thời gian chấm", async () => {
  const send = (kind: string) => b(kind, { BROADCAST_INPUT: "Tính" });
  const source = project([
    flag(send("event_broadcastandwait"), say("sau")),
    { message: "tính", body: [b("control_wait", { DURATION: 3600 }), say("trước")] },
  ]);
  const result = await run(source);
  expect(result.output).toBe("trước\nsau\n");
  expect(result.timeMs).toBeLessThan(500);
});

it("lặp mãi thì hết giờ, và tiến trình chấm vẫn làm được việc khác", async () => {
  let beats = 0;
  const timer = setInterval(() => beats++, 5);
  const loop = await run(project([flag(set("i", 0), forever(change("i", 1)))]), "", {
    timeLimitMs: 300,
  });
  clearInterval(timer);
  expect(loop.outcome).toBe("TIME_LIMIT");
  expect(loop.timeMs).toBeLessThan(600);
  expect(beats).toBeGreaterThan(3);
  const waiting = project([flag(forever(b("control_wait", { DURATION: 1 })))]);
  expect((await run(waiting, "", { timeLimitMs: 200 })).outcome).toBe("TIME_LIMIT");
});

it("danh sách và chuỗi phình mãi thì báo hết bộ nhớ, không làm sập máy chấm", async () => {
  const double = b("operator_join", { STRING1: v("s"), STRING2: v("s") });
  const text = project([flag(set("s", "quýt"), forever(set("s", double)))]);
  expect((await run(text)).outcome).toBe("MEMORY_LIMIT");
  const lists = project([
    flag(
      set("s", "x".repeat(1000)),
      forever(add(b("operator_join", { STRING1: v("s"), STRING2: "y" }), "a")),
    ),
  ]);
  expect((await run(lists, "", { memoryLimitMb: 16 })).outcome).toBe("MEMORY_LIMIT");
});

it("một triệu lượt lặp chạy trong giới hạn một giây", async () => {
  const source = project([
    flag(
      set("tong", 0),
      set("i", 0),
      repeat(1_000_000, change("i", 1), set("tong", math("add", v("tong"), v("i")))),
      say(v("tong")),
    ),
  ]);
  const result = await run(source);
  expect(result).toMatchObject({ outcome: "OK", output: "500000500000\n" });
});

it("khối chuyển động bị bỏ qua, khối cần màn hình thì báo đúng tên", async () => {
  const moving = project([flag(b("motion_movesteps", { STEPS: 10 }), say("xong"))]);
  expect(projectProblem(moving)).toBeNull();
  expect(await outputOf(moving)).toBe("xong\n");
  const game = project([flag(when(b("sensing_mousedown"), [say("chạm")]))]);
  expect(projectProblem(game)).toContain('"chuột được nhấn"');
  expect((await run(game)).outcome).toBe("UNSUPPORTED");
});

it("dự án rỗng, tệp hỏng và khối nối vòng tròn đều bị từ chối", () => {
  expect(projectProblem(project([]))).toContain("cờ xanh");
  for (const bad of ["", "{}", "[]", '{"targets":[1]}', '{"targets":[{"name":1}]}']) {
    expect(projectProblem(bad)).toContain("bị hỏng");
  }
  const raw = JSON.parse(sum) as { targets: { blocks: Record<string, { next?: string }> }[] };
  const blocks = raw.targets[1]?.blocks ?? {};
  (blocks["khoi-3"] as { next?: string }).next = "khoi-0";
  expect(projectProblem(JSON.stringify(raw))).toContain("bị hỏng");
});

it("thu gọn bỏ hình và khối rời nhưng chạy ra đúng kết quả cũ", async () => {
  const n = b("argument_reporter_string_number", {}, of("VALUE", "n"));
  const source = project(
    [
      flag(
        ask(),
        call("in %s", answer()),
        repeat(2, when(test("gt", v("x"), 1), [say("to")], [say("nhỏ")])),
      ),
      { custom: { proccode: "in %s", params: ["n"] }, body: [say(math("multiply", n, v("x")))] },
    ],
    { variables: { x: 3 } },
  );
  const packed = packProject(source);
  expect(packed.length).toBeLessThan(source.length / 2);
  expect(packed).not.toContain("costumes");
  expect(packProject(packed)).toBe(packed);
  expect(projectText(packed)).toBe(projectText(source));
  expect(await outputOf(packed, "7")).toBe("21\nto\nto\n");
  expect(await outputOf(source, "7")).toBe("21\nto\nto\n");
});

it("viết khối lệnh ra chữ cho người chấm đọc", () => {
  const source = project([
    flag(
      ask(),
      set("tổng", 0),
      repeat(answer(), change("tổng", math("add", 1, v("i")))),
      when(test("gt", v("tổng"), 10), [say("lớn")], [say(v("tổng"))]),
    ),
  ]);
  expect(projectText(source)).toBe(
    [
      "khi bấm cờ xanh",
      '  hỏi "?" và đợi',
      "  đặt tổng thành 0",
      "  lặp lại trả lời lần",
      "    thay đổi tổng một lượng (1 + i)",
      "  nếu (tổng > 10) thì",
      '    nói "lớn"',
      "  nếu không thì",
      "    nói tổng",
    ].join("\n"),
  );
  expect(countBlocks(source)).toBe(11);
  const shapes = projectTokens(source).filter((t) => t.line === 5);
  expect(shapes.map((t) => t.shape)).toEqual([
    "thay đổi",
    "ten",
    "một lượng",
    "(",
    "0",
    "+",
    "ten",
    ")",
  ]);
});
