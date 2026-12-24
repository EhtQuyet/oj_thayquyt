import type { Mail } from "./mailer.ts";

interface Letter {
  to: string;
  subject: string;
  hello: string;
  lines: string[];
  button: { label: string; url: string };
  /** Câu nhỏ ở cuối: vì sao nhận thư này. */
  note: string;
}

const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c,
  );
/** Tiêu đề thư là một dòng; tên lớp hay tên bài có xuống dòng thì gộp lại. */
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** Bảng và style nằm thẳng trong thẻ vì nhiều hộp thư bỏ CSS. Không ảnh, không theo dõi mở thư. */
export function writeMail({ to, subject, hello, lines, button, note }: Letter): Mail {
  const p = (text: string) =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.6">${escape(text)}</p>`;
  return {
    to,
    subject: oneLine(subject),
    text: `${[hello, ...lines, `${button.label}:\n${button.url}`, note].join("\n\n")}\n`,
    html: `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(oneLine(subject))}</title></head>
<body style="margin:0;background:#edf2fa;color:#1b2036;font-family:Inter,'Segoe UI',Roboto,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #d5ddeb;border-radius:12px">
<tr><td style="padding:16px 28px;background:#1b2036;color:#ffffff;font-size:20px;font-weight:700;border-radius:11px 11px 0 0">ThayQuyt</td></tr>
<tr><td style="padding:28px 28px 12px">${p(hello)}${lines.map(p).join("")}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px"><tr><td style="background:#ff6b00;border-radius:8px">
<a href="${escape(button.url)}" style="display:inline-block;padding:12px 22px;color:#1b2036;font-size:16px;font-weight:600;text-decoration:none">${escape(button.label)}</a>
</td></tr></table>
<p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#525a75">Nút không bấm được thì chép địa chỉ này vào trình duyệt:<br><span style="word-break:break-all">${escape(button.url)}</span></p>
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #d5ddeb;font-size:14px;line-height:1.6;color:#525a75">${escape(note)}</td></tr>
</table></td></tr></table>
</body>
</html>
`,
  };
}
