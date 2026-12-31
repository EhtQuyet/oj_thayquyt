import { BLANK, type Question } from "@thayquyt/contracts";
import {
  answerOf,
  type ExamVersion,
  letterOf,
  matchColumns,
  mixedCards,
  partsOf,
  printed,
} from "./exam-codes.ts";
import { splitFormulas } from "./formula.ts";
import { escapeXml, OFFICE, RELS, XML } from "./sheet.ts";
import { wordFormula } from "./word-math.ts";
import { writeZip } from "./zip.ts";

/** Ảnh PNG của một câu, cỡ tính bằng điểm ảnh. */
export interface Picture {
  bytes: Uint8Array<ArrayBuffer>;
  width: number;
  height: number;
}
export interface PaperInfo {
  title: string;
  /** Dòng góc trái: tên trường. Bỏ trống được. */
  school: string;
  /** "Toán lớp 9". */
  subject: string;
  minutes: number | null;
}

const TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml";
const NS = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${OFFICE}" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"`;

/** Giấy A4, lề 2 cm; đơn vị là 1/20 điểm. */
const PAGE = { width: 11906, height: 16838, margin: 1134 };
const TEXT_WIDTH = PAGE.width - 2 * PAGE.margin;
const PX = 9525;
const PICTURE_MAX = { width: 420, height: 260 };

interface Look {
  bold?: boolean;
  italic?: boolean;
  font?: string;
  /** Cỡ chữ, tính bằng nửa điểm. */
  size?: number;
}
const run = (text: string, { bold, italic, font, size }: Look = {}) => {
  const look = [
    font && `<w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/>`,
    bold && "<w:b/>",
    italic && "<w:i/>",
    size && `<w:sz w:val="${size}"/>`,
  ]
    .filter(Boolean)
    .join("");
  const body = text
    .split("\n")
    .map((line) =>
      line
        .split("\t")
        .map((bit) => (bit ? `<w:t xml:space="preserve">${escapeXml(bit)}</w:t>` : ""))
        .join("<w:tab/>"),
    )
    .join("<w:br/>");
  return `<w:r>${look && `<w:rPr>${look}</w:rPr>`}${body}</w:r>`;
};
/** Chữ có lẫn công thức. Công thức viết sai thì in nguyên văn. */
const rich = (text: string, look?: Look) =>
  splitFormulas(text)
    .map((piece) => (piece.formula && wordFormula(piece.formula.tex)) || run(piece.text, look))
    .join("");

interface Shape {
  align?: "center" | "right";
  before?: number;
  after?: number;
  indent?: number;
  /** Chỗ dừng của phím tab. */
  tabs?: { at: number; dots?: boolean }[];
  /** Không để đoạn này nằm cuối trang mà đoạn sau sang trang mới. */
  withNext?: boolean;
  boxed?: boolean;
  extra?: string;
}
const paragraph = (content: string, shape: Shape = {}) => {
  const { align, before = 0, after = 60, indent, tabs, withNext, boxed, extra = "" } = shape;
  const side = (name: string) =>
    `<w:${name} w:val="single" w:sz="4" w:space="4" w:color="808080"/>`;
  // Thứ tự các thẻ là bắt buộc, Word báo tệp hỏng nếu đảo.
  const settings = [
    withNext && "<w:keepNext/>",
    "<w:keepLines/>",
    boxed && `<w:pBdr>${["top", "left", "bottom", "right"].map(side).join("")}</w:pBdr>`,
    tabs &&
      `<w:tabs>${tabs.map(({ at, dots }) => `<w:tab w:val="left"${dots ? ' w:leader="dot"' : ""} w:pos="${at}"/>`).join("")}</w:tabs>`,
    `<w:spacing w:before="${before}" w:after="${after}"/>`,
    indent !== undefined && `<w:ind w:left="${indent}"/>`,
    align && `<w:jc w:val="${align}"/>`,
    extra,
  ]
    .filter(Boolean)
    .join("");
  return `<w:p><w:pPr>${settings}</w:pPr>${content}</w:p>`;
};

const cell = (width: number, content: string) =>
  `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>${content}</w:tc>`;
const BORDERS = `<w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map((s) => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="auto"/>`).join("")}</w:tblBorders>`;
/** `rows` là ruột của từng ô, đã gói thành đoạn. Dòng đầu lặp lại khi bảng sang trang nếu `head`. */
const table = (widths: number[], rows: string[][], { lines = false, head = false } = {}) =>
  `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, b) => a + b, 0)}" w:type="dxa"/>${lines ? BORDERS : ""}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>${rows
    .map(
      (cells, y) =>
        `<w:tr><w:trPr><w:cantSplit/>${head && y === 0 ? "<w:tblHeader/>" : ""}</w:trPr>${cells.map((c, x) => cell(widths[x] ?? 0, c)).join("")}</w:tr>`,
    )
    .join("")}</w:tbl>`;

const drawing = (rel: string, id: number, { width, height }: Picture, alt: string) => {
  const scale = Math.min(1, PICTURE_MAX.width / width, PICTURE_MAX.height / height);
  const cx = Math.round(width * scale * PX);
  const cy = Math.round(height * scale * PX);
  const name = `name="Hinh ${id}" descr="${escapeXml(alt)}"`;
  return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" ${name}/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" ${name}/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rel}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
};

/** Bề rộng ước chừng của chữ khi in: lệnh LaTeX không chiếm chỗ bằng số ký tự của nó. */
const printedLength = (text: string) =>
  text.replace(/\\[a-zA-Z]+/g, "x").replace(/[{}$\\]/g, "").length;
/** Đáp án ngắn thì xếp bốn hoặc hai đáp án một dòng cho đỡ tốn giấy. */
function perLine(options: { text: string }[]): 1 | 2 | 4 {
  const longest = Math.max(...options.map((o) => printedLength(o.text)));
  if (options.some((o) => o.text.includes("\n")) || longest > 38) return 1;
  return longest > 16 ? 2 : 4;
}

function choices({ options }: Question) {
  const each = perLine(options);
  const step = Math.floor(TEXT_WIDTH / each);
  const tabs = Array.from({ length: each - 1 }, (_, i) => ({ at: step * (i + 1) }));
  const lines: string[] = [];
  for (let i = 0; i < options.length; i += each) {
    const content = options
      .slice(i, i + each)
      .map((o, j) => run(`${letterOf(i + j)}. `, { bold: true }) + rich(o.text))
      .join(run("\t"));
    lines.push(paragraph(content, { tabs, withNext: i + each < options.length }));
  }
  return lines.join("");
}

/** Các dòng chấm để học sinh viết bài. */
const writingLines = (count: number) =>
  Array.from({ length: count }, () =>
    paragraph(run("\t"), { tabs: [{ at: TEXT_WIDTH - 60, dots: true }], after: 120 }),
  ).join("");
/** Chỗ làm của các kiểu câu không phải chọn đáp án. */
function workspace(q: Question): string {
  switch (q.type) {
    case "short":
      return paragraph(run("Trả lời: \t"), { tabs: [{ at: 5000, dots: true }] });
    case "column":
      return (
        paragraph(run(q.column ? `${q.column.a} ${q.column.op} ${q.column.b}` : ""), {
          withNext: true,
        }) + writingLines(4)
      );
    case "match": {
      const { left, right } = matchColumns(q);
      return (
        table(
          [Math.floor(TEXT_WIDTH / 2), Math.floor(TEXT_WIDTH / 2)],
          left.map((text, i) => [
            paragraph(run(`${i + 1}. `, { bold: true }) + rich(text)),
            paragraph(run(`${letterOf(i)}. `, { bold: true }) + rich(right[i]?.text ?? "")),
          ]),
        ) + paragraph(run("Trả lời: \t"), { before: 60, tabs: [{ at: 7000, dots: true }] })
      );
    }
    case "order":
      return (
        mixedCards(q)
          .map((card, i) =>
            paragraph(run(`${letterOf(i)}. `, { bold: true }) + rich(card.text), {
              withNext: true,
            }),
          )
          .join("") + paragraph(run("Thứ tự đúng: \t"), { tabs: [{ at: 7000, dots: true }] })
      );
    case "graph":
      return writingLines(8);
    case "essay":
      return writingLines(Math.min(16, 4 + 3 * (q.rubric?.length ?? 1)));
    default:
      return "";
  }
}

function question(q: Question, number: number, picture: string | null): string {
  const more = q.type === "multiple" ? run(" (chọn mọi đáp án đúng)", { italic: true }) : "";
  const parts = [
    paragraph(
      run(`Câu ${number}. `, { bold: true }) +
        rich(q.prompt.replaceAll(BLANK, "...........")) +
        more,
      {
        before: 100,
        withNext: true,
      },
    ),
  ];
  if (q.code) {
    parts.push(
      paragraph(run(q.code, { font: "Consolas", size: 21 }), {
        boxed: true,
        indent: 284,
        before: 60,
        after: 120,
        withNext: true,
      }),
    );
  }
  if (picture) parts.push(paragraph(picture, { align: "center", withNext: true }));
  if (["short", "fill", "column", "match", "order", "graph", "essay"].includes(q.type)) {
    parts.push(workspace(q));
  } else if (q.type === "statements") {
    parts.push(
      ...q.options.map((o, i) =>
        paragraph(run(`${"abcd"[i] ?? ""}) `, { bold: true }) + rich(o.text), {
          withNext: i < q.options.length - 1,
        }),
      ),
    );
  } else parts.push(choices(q));
  return parts.join("");
}

const section = (footer: string) =>
  `<w:sectPr><w:footerReference w:type="default" r:id="${footer}"/><w:pgSz w:w="${PAGE.width}" w:h="${PAGE.height}"/><w:pgMar w:top="${PAGE.margin}" w:right="${PAGE.margin}" w:bottom="${PAGE.margin}" w:left="${PAGE.margin}" w:header="567" w:footer="567" w:gutter="0"/><w:pgNumType w:start="1"/></w:sectPr>`;
const field = (name: string) =>
  `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ${name} </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`;

const heading = ({ school, title, subject, minutes }: PaperInfo) =>
  table(
    [Math.floor(TEXT_WIDTH * 0.42), Math.ceil(TEXT_WIDTH * 0.58)],
    [
      [
        paragraph(run(school, { bold: true }), { align: "center" }),
        paragraph(run(title, { bold: true, size: 26 }), { align: "center" }) +
          paragraph(run(`Môn: ${subject}`), { align: "center" }) +
          (minutes === null
            ? ""
            : paragraph(run(`Thời gian làm bài: ${minutes} phút`, { italic: true }), {
                align: "center",
              })),
      ],
    ],
  );

interface Body {
  /** Mỗi phần một chân trang riêng, số trang đếm lại từ 1. */
  sections: { content: string; footer: string }[];
  media?: Uint8Array<ArrayBuffer>[];
}
function wordFile({ sections, media = [] }: Body): Blob {
  const footerId = (i: number) => `rIdChan${i + 1}`;
  const body = sections
    .map(({ content }, i) => {
      const end = section(footerId(i));
      if (i === sections.length - 1) return content + end;
      // Dấu hết phần nằm trong đoạn cuối của phần đó; thêm một đoạn trống có thể đẻ ra trang trắng.
      const at = content.lastIndexOf("</w:pPr>");
      return content.slice(0, at) + end + content.slice(at);
    })
    .join("");
  const rel = (id: string, type: string, target: string) =>
    `<Relationship Id="${id}" Type="${OFFICE}/${type}" Target="${target}"/>`;
  const texts: Record<string, string> = {
    "[Content_Types].xml": `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="${TYPE}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${TYPE}.styles+xml"/>${sections.map((_, i) => `<Override PartName="/word/footer${i + 1}.xml" ContentType="${TYPE}.footer+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `<Relationships xmlns="${RELS}">${rel("rId1", "officeDocument", "word/document.xml")}</Relationships>`,
    "word/document.xml": `<w:document ${NS}><w:body>${body}</w:body></w:document>`,
    "word/styles.xml": `<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="vi-VN"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`,
    "word/_rels/document.xml.rels": `<Relationships xmlns="${RELS}">${rel("rIdKieu", "styles", "styles.xml")}${sections.map((_, i) => rel(footerId(i), "footer", `footer${i + 1}.xml`)).join("")}${media.map((_, i) => rel(`rIdHinh${i + 1}`, "image", `media/hinh${i + 1}.png`)).join("")}</Relationships>`,
    ...Object.fromEntries(
      sections.map(({ footer }, i) => [
        `word/footer${i + 1}.xml`,
        `<w:ftr ${NS}>${paragraph(run(`${footer}, trang `) + field("PAGE") + run("/") + field("SECTIONPAGES"), { align: "center" })}</w:ftr>`,
      ]),
    ),
  };
  const zip = writeZip([
    ...Object.entries(texts).map(([path, text]) => ({ path, text: XML + text })),
    ...media.map((bytes, i) => ({ path: `word/media/hinh${i + 1}.png`, text: bytes })),
  ]);
  return new Blob([zip], { type: `${TYPE}.document` });
}

/** Tệp đề: mỗi mã bắt đầu ở trang mới và có số trang riêng. Không có đáp án trong tệp này. */
export function paperFile(
  info: PaperInfo,
  versions: ExamVersion[],
  pictures: Map<string, Picture>,
): Blob {
  const names = [...pictures.keys()];
  let drawn = 0;
  const sections = versions.map(({ code, questions }) => {
    let number = 0;
    const parts = partsOf(questions);
    const content = parts.map(({ title, questions: list }, p) => {
      const lead = title
        ? paragraph(
            run(`PHẦN ${["I", "II", "III", "IV", "V"][p]}. ${title}. `, { bold: true }) +
              run(
                list.length === 1
                  ? `Thí sinh trả lời câu ${number + 1}.`
                  : `Thí sinh trả lời từ câu ${number + 1} đến câu ${number + list.length}.`,
              ),
            { before: 200, withNext: true },
          )
        : "";
      const body = list.map((q) => {
        const picture = q.image && pictures.get(q.image.fileId);
        return question(
          q,
          ++number,
          q.image && picture
            ? drawing(`rIdHinh${names.indexOf(q.image.fileId) + 1}`, ++drawn, picture, q.image.alt)
            : null,
        );
      });
      return lead + body.join("");
    });
    const student = paragraph(
      run("Họ và tên: \t Lớp: \t ") + run(`  Mã đề ${code}`, { bold: true }),
      {
        before: 160,
        after: 160,
        tabs: [
          { at: 5600, dots: true },
          { at: 7700, dots: true },
        ],
      },
    );
    return {
      content:
        heading(info) +
        student +
        content.join("") +
        paragraph(run("HẾT", { bold: true }), { align: "center", before: 240 }),
      footer: `Mã đề ${code}`,
    };
  });
  return wordFile({ sections, media: [...pictures.values()].map((p) => p.bytes) });
}

/** Bao nhiêu mã một bảng thì còn vừa bề ngang giấy. */
const CODES_PER_TABLE = 6;

/** Tệp đáp án, tách riêng để không lẫn vào đề phát cho học sinh. */
export function answerFile(info: PaperInfo, versions: ExamVersion[]): Blob {
  const tables: string[] = [];
  for (let from = 0; from < versions.length; from += CODES_PER_TABLE) {
    const shown = versions.slice(from, from + CODES_PER_TABLE);
    const lists = shown.map((v) => printed(v.questions));
    const first = 900;
    const width = Math.min(2200, Math.floor((TEXT_WIDTH - first) / shown.length));
    const text = (value: string, bold = false) =>
      paragraph(rich(value, { bold }), { align: "center", before: 30, after: 30 });
    tables.push(
      table(
        [first, ...shown.map(() => width)],
        [
          [text("Câu", true), ...shown.map((v) => text(`Mã ${v.code}`, true))],
          ...(lists[0] ?? []).map((_, i) => [
            text(String(i + 1)),
            ...lists.map((list) => text(list[i] ? answerOf(list[i]) : "")),
          ]),
        ],
        { lines: true, head: true },
      ) + paragraph("", { after: 200 }),
    );
  }
  const hasStatements = versions[0]?.questions.some((q) => q.type === "statements");
  return wordFile({
    sections: [
      {
        content:
          paragraph(run(`ĐÁP ÁN: ${info.title}`, { bold: true, size: 26 }), { align: "center" }) +
          paragraph(run(`Môn: ${info.subject}`), { align: "center", after: 200 }) +
          tables.join("") +
          (hasStatements
            ? paragraph(
                run("Câu đúng sai ghi lần lượt ý a, b, c, d: Đ là đúng, S là sai.", {
                  italic: true,
                }),
              )
            : ""),
        footer: "Đáp án",
      },
    ],
  });
}

/** Tải ảnh của đề về và đổi sang PNG, vì Word đời cũ không đọc được WebP. Ảnh nào hỏng thì trả tên về. */
export async function loadPictures(questions: Question[], links: Record<string, string>) {
  const pictures = new Map<string, Picture>();
  let lost = 0;
  for (const id of new Set(questions.flatMap((q) => (q.image ? [q.image.fileId] : [])))) {
    try {
      const reply = await fetch(links[id] ?? "");
      if (!reply.ok) throw new Error("Không tải được ảnh");
      const bitmap = await createImageBitmap(await reply.blob());
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
      const png = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
      if (!png) throw new Error("Không đổi được ảnh");
      pictures.set(id, {
        bytes: new Uint8Array(await png.arrayBuffer()),
        width: bitmap.width,
        height: bitmap.height,
      });
    } catch {
      lost++;
    }
  }
  return { pictures, lost };
}
