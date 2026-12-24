import { deflateRawSync } from "node:zlib";
import { expect, test } from "vitest";
import { readTestPack, samplePack, writeTestPack } from "./test-zip.ts";
import { writeZip } from "./zip.ts";

const pack = async (files: Record<string, string>) => {
  const blob = writeZip(Object.entries(files).map(([path, text]) => ({ path, text })));
  return readTestPack(await buffer(blob));
};
const buffer = (blob: Blob) => new Response(blob).arrayBuffer();

test("tệp mẫu đọc lại đúng nhóm, điểm và ví dụ", async () => {
  const { groups, samples, notes } = await readTestPack(await buffer(samplePack()));
  expect(groups.map((g) => [g.name, g.points, g.tests.length])).toEqual([
    ["Phần 1", 40, 2],
    ["Phần 2", 60, 1],
  ]);
  expect(samples).toEqual([{ input: "1 2\n", output: "3\n", note: "" }]);
  expect(notes).toEqual([]);
});

test("nén cả thư mục, xếp theo số, đuôi .INP và xuống dòng kiểu Windows", async () => {
  const { groups, samples, notes } = await pack({
    "cong/Phần 1 (100)/10.INP": "10",
    "cong/Phần 1 (100)/10.OUT": "x",
    "cong/Phần 1 (100)/2.inp": "2\r\n3\r\n",
    "cong/Phần 1 (100)/2.out": "5",
    "cong/__MACOSX/a.in": "rác",
    "cong/doc.md": "ghi chú",
    "cong/vi-du/1.in": "1 1",
    "cong/vi-du/1.out": "2",
  });
  expect(groups[0]?.tests.map((t) => t.input)).toEqual(["2\n3\n", "10"]);
  expect(groups).toHaveLength(1);
  expect(samples).toHaveLength(1);
  expect(notes[0]).toContain("doc.md");
});

test("bộ test kiểu Themis: mỗi test một thư mục", async () => {
  const themis = (n: number) =>
    Object.fromEntries(
      Array.from({ length: n }, (_, i) => [
        [`BAI/Test${i + 1}/BAI.INP`, `${i + 1}`],
        [`BAI/Test${i + 1}/BAI.OUT`, "ok"],
      ]).flat() as [string, string][],
    );
  const few = await pack(themis(3));
  expect(few.groups.map((g) => g.points)).toEqual([33, 33, 34]);
  const many = await pack(themis(25));
  expect(many.groups).toHaveLength(1);
  expect(many.groups[0]?.tests[9]?.input).toBe("10");
});

test("sai chuẩn thì nói rõ sai ở đâu", async () => {
  const wrong: [Record<string, string>, RegExp][] = [
    [{ "Phần 1 (100)/1.in": "1" }, /Phần 1 \(100\)\/1 .*thiếu tệp \.out/],
    [{ "1.out": "1" }, /thiếu tệp \.in/],
    [{ "a.txt": "1" }, /Không thấy cặp tệp/],
    [{ "A (40)/1.in": "", "A (40)/1.out": "", "B/1.in": "", "B/1.out": "" }, /B chưa ghi điểm/],
    [{ "1.in": "x".repeat(20_001), "1.out": "" }, /1\.in dài 20\.001 ký tự/],
    [{ "1.in": "", "1.inp": "", "1.out": "" }, /bị trùng/],
  ];
  for (const [files, message] of wrong) await expect(pack(files)).rejects.toThrow(message);
  await expect(readTestPack(new TextEncoder().encode("không phải zip").buffer)).rejects.toThrow(
    "không phải tệp zip",
  );
});

test("tệp nén: đọc được, còn khai gian dung lượng thì từ chối", async () => {
  const make = (declared: number) => {
    const body = deflateRawSync(Buffer.from("5 6\n".repeat(100)));
    const file = (name: string, offset: number) => {
      const local = Buffer.alloc(30);
      local.writeUInt32LE(0x04034b50, 0);
      local.writeUInt16LE(name.length, 26);
      const entry = Buffer.alloc(46);
      entry.writeUInt32LE(0x02014b50, 0);
      entry.writeUInt16LE(8, 10);
      entry.writeUInt32LE(body.length, 20);
      entry.writeUInt32LE(declared, 24);
      entry.writeUInt16LE(name.length, 28);
      entry.writeUInt32LE(offset, 42);
      return {
        local: Buffer.concat([local, Buffer.from(name), body]),
        entry: Buffer.concat([entry, Buffer.from(name)]),
      };
    };
    const first = file("1.in", 0);
    const second = file("1.out", first.local.length);
    const index = Buffer.concat([first.entry, second.entry]);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(2, 10);
    end.writeUInt32LE(first.local.length + second.local.length, 16);
    return new Uint8Array(Buffer.concat([first.local, second.local, index, end])).buffer;
  };
  const { groups } = await readTestPack(make(400));
  expect(groups[0]).toMatchObject({ name: "Bộ test", points: 100 });
  expect(groups[0]?.tests[0]?.input).toHaveLength(400);
  await expect(readTestPack(make(10))).rejects.toThrow("bị hỏng");
});

test("tải bộ test về rồi nhập lại thì như cũ, kể cả tên nhóm có ký tự lạ", async () => {
  const groups = [
    { name: "n < 10 / dễ", points: 50, tests: [{ input: "1\n", output: "1\n" }] },
    { name: "n < 10 / dễ", points: 50, tests: [{ input: "2\n", output: "2\n" }] },
  ];
  const back = await readTestPack(await buffer(writeTestPack(groups, [])));
  expect(back.groups.map((g) => g.tests)).toEqual(groups.map((g) => g.tests));
  expect(back.groups.map((g) => g.points)).toEqual([50, 50]);
});
