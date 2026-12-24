import {
  MAX_GROUPS,
  MAX_SAMPLES,
  MAX_TEST_CHARS,
  MAX_TESTS_PER_GROUP,
  MAX_TOTAL_CHARS,
  type SaveProblemBody,
  TOTAL_POINTS,
} from "@thayquyt/contracts";
import { readZip, writeZip, ZipError } from "./zip.ts";

/*
 * Chuẩn tệp zip bộ test (docs/05 có bản đầy đủ):
 *   Phần 1 (40)/1.in, 1.out, 2.in, 2.out
 *   Phần 2 (60)/1.in, 1.out
 *   vi-du/1.in, 1.out
 * Thư mục là nhóm test, số trong ngoặc là điểm. Đọc được cả bộ test kiểu Themis.
 */

type Group = SaveProblemBody["groups"][number];
type Sample = SaveProblemBody["statement"]["samples"][number];
export interface TestPack {
  groups: Group[];
  samples: Sample[];
  /** Những điều người soạn nên biết, ví dụ điểm đã được chia đều. */
  notes: string[];
}

const SAMPLES = "vi-du";
const INPUT = /^(.*)\.(in|inp)$/i;
const OUTPUT = /^(.*)\.(out|ans|ok)$/i;
const JUNK = /(^|\/)(__MACOSX|\.[^/]*|Thumbs\.db|desktop\.ini)(\/|$)/i;
const natural = new Intl.Collator("vi", { numeric: true, sensitivity: "base" }).compare;

/** Chia 100 điểm cho n nhóm; phần dư dồn vào các nhóm cuối, thường là nhóm khó. */
const shares = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const base = Math.floor(TOTAL_POINTS / n);
    return base + (i >= n - (TOTAL_POINTS % n) ? 1 : 0);
  });

interface Pair {
  input: string;
  output: string;
}

/** Đọc bộ test. Lỗi nào cũng nói rõ tệp nào sai để người soạn sửa rồi nén lại. */
export async function readTestPack(file: ArrayBuffer): Promise<TestPack> {
  const files = (await readZip(file)).filter((e) => !JUNK.test(e.path));
  const isTest = ({ path }: { path: string }) => INPUT.test(path) || OUTPUT.test(path);
  const entries = files.filter(isTest);
  const ignored = files.filter((e) => !isTest(e)).map((e) => e.path);
  // Nén cả thư mục thì mọi test nằm trong một thư mục chung; bỏ nó đi.
  let paths = entries.map((e) => e.path.split("/"));
  while (
    paths.some((p) => p.length > 2) &&
    paths.every((p) => p.length > 1 && p[0] === paths[0]?.[0])
  ) {
    paths = paths.map((p) => p.slice(1));
  }

  const folders = new Map<string, Map<string, { input?: string; output?: string }>>();
  for (const [i, entry] of entries.entries()) {
    const parts = paths[i] ?? [];
    const name = parts.at(-1) ?? "";
    const folder = parts.slice(0, -1).join("/");
    const isInput = INPUT.exec(name);
    const match = isInput ?? OUTPUT.exec(name);
    if (!match) continue;
    let text: string;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(entry.bytes);
    } catch {
      throw new ZipError(`${entry.path} không phải tệp chữ UTF-8`);
    }
    if (text.includes("\0")) throw new ZipError(`${entry.path} không phải tệp chữ`);
    text = text.replace(/\r\n?/g, "\n");
    if (text.length > MAX_TEST_CHARS) {
      throw new ZipError(
        `${entry.path} dài ${text.length.toLocaleString("vi-VN")} ký tự, mỗi tệp tối đa ${MAX_TEST_CHARS.toLocaleString("vi-VN")}`,
      );
    }
    const tests = folders.get(folder) ?? new Map<string, { input?: string; output?: string }>();
    folders.set(folder, tests);
    const key = (match[1] ?? "").toLowerCase();
    const side = isInput ? "input" : "output";
    const test = tests.get(key) ?? {};
    if (test[side] !== undefined) throw new ZipError(`${entry.path} bị trùng với một tệp khác`);
    tests.set(key, { ...test, [side]: text });
  }

  const list = [...folders].sort(([a], [b]) => natural(a, b));
  const pairs = (folder: string, tests: Map<string, Partial<Pair>>): Pair[] =>
    [...tests]
      .sort(([a], [b]) => natural(a, b))
      .map(([key, { input, output }]) => {
        const where = folder ? `${folder}/${key}` : key;
        if (input === undefined) throw new ZipError(`${where} có đáp án nhưng thiếu tệp .in`);
        if (output === undefined) throw new ZipError(`${where} có tệp vào nhưng thiếu tệp .out`);
        return { input, output };
      });
  const all = list.map(([folder, tests]) => ({ folder, tests: pairs(folder, tests) }));
  const samples = all.find((f) => f.folder.toLowerCase() === SAMPLES)?.tests ?? [];
  const found = all.filter((f) => f.folder.toLowerCase() !== SAMPLES);
  if (found.length === 0) {
    throw new ZipError("Không thấy cặp tệp .in và .out nào. Xem lại chuẩn ở tệp mẫu.");
  }

  const notes: string[] = [];
  const named = found.map(({ folder, tests }) => {
    const match = /^(.*?)\s*\((\d+)\)$/.exec(folder);
    return { name: match?.[1] || folder, points: match ? Number(match[2]) : null, tests };
  });
  let groups: Group[];
  if (named.every((g) => g.points !== null)) {
    groups = named.map((g) => ({ ...g, name: g.name.slice(0, 100), points: g.points ?? 0 }));
  } else if (named.some((g) => g.points !== null)) {
    const missing = named.find((g) => g.points === null)?.name || "ngoài cùng";
    throw new ZipError(`Thư mục ${missing} chưa ghi điểm, ví dụ "Phần 1 (40)"`);
  } else if (named.length > MAX_GROUPS && named.every((g) => g.tests.length === 1)) {
    // Themis: mỗi test một thư mục. Nhiều quá số nhóm cho phép thì gộp lại.
    groups = [{ name: "Bộ test", points: TOTAL_POINTS, tests: named.flatMap((g) => g.tests) }];
    notes.push(`Có ${named.length} thư mục, mỗi thư mục một test, nên đã gộp thành một nhóm.`);
  } else {
    const points = shares(named.length);
    groups = named.map(({ name, tests }, i) => ({
      name: name.slice(0, 100) || "Bộ test",
      points: points[i] ?? 0,
      tests,
    }));
    if (named.length > 1) notes.push("Tên thư mục không ghi điểm nên 100 điểm được chia đều.");
  }

  if (groups.length > MAX_GROUPS) {
    throw new ZipError(`Có ${groups.length} nhóm, tối đa ${MAX_GROUPS} nhóm`);
  }
  const crowded = groups.find((g) => g.tests.length > MAX_TESTS_PER_GROUP);
  if (crowded) {
    throw new ZipError(
      `Nhóm ${crowded.name} có ${crowded.tests.length} test, tối đa ${MAX_TESTS_PER_GROUP}`,
    );
  }
  const size = groups
    .flatMap((g) => g.tests)
    .reduce((sum, t) => sum + t.input.length + t.output.length, 0);
  if (size > MAX_TOTAL_CHARS) {
    throw new ZipError(
      `Cả bộ test dài ${size.toLocaleString("vi-VN")} ký tự, tối đa ${MAX_TOTAL_CHARS.toLocaleString("vi-VN")}`,
    );
  }
  if (samples.length > MAX_SAMPLES) {
    notes.push(`Thư mục ${SAMPLES} có ${samples.length} ví dụ, chỉ lấy ${MAX_SAMPLES} ví dụ đầu.`);
  }
  if (ignored.length > 0) {
    const names = ignored.slice(0, 3).join(", ");
    notes.push(`Bỏ qua ${ignored.length} tệp không phải test: ${names}.`);
  }
  return {
    groups,
    samples: samples.slice(0, MAX_SAMPLES).map((s) => ({ ...s, note: "" })),
    notes,
  };
}

/** Gói bộ test đang có theo đúng chuẩn, để sửa ngoài máy hoặc cất giữ. */
export function writeTestPack(groups: Group[], samples: Pick<Sample, "input" | "output">[]): Blob {
  const pair = (folder: string, test: Pair, i: number) => [
    { path: `${folder}/${i + 1}.in`, text: test.input },
    { path: `${folder}/${i + 1}.out`, text: test.output },
  ];
  const used = new Set<string>();
  return writeZip([
    ...samples.flatMap((s, i) => pair(SAMPLES, s, i)),
    ...groups.flatMap(({ name, points, tests }, g) => {
      // Windows không cho các ký tự này trong tên thư mục.
      const safe = name.replace(/[<>:"/\\|?*\p{Cc}]/gu, " ").trim() || `Nhóm ${g + 1}`;
      const unique = used.has(safe.toLowerCase()) ? `${safe} ${g + 1}` : safe;
      used.add(unique.toLowerCase());
      return tests.flatMap((t, i) => pair(`${unique} (${points})`, t, i));
    }),
  ]);
}

/** Tệp mẫu: bài cộng hai số, hai nhóm. */
export const samplePack = () =>
  writeTestPack(
    [
      {
        name: "Phần 1",
        points: 40,
        tests: [
          { input: "2 3\n", output: "5\n" },
          { input: "10 20\n", output: "30\n" },
        ],
      },
      {
        name: "Phần 2",
        points: 60,
        tests: [{ input: "1000000000 1000000000\n", output: "2000000000\n" }],
      },
    ],
    [{ input: "1 2\n", output: "3\n" }],
  );
