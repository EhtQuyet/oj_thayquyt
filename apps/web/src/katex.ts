import "katex/dist/katex.min.css";
import katex from "katex";
// Thêm lệnh \ce{...} cho công thức và phương trình hoá học.
import "katex/contrib/mhchem";

/** Công thức viết sai thì hiện nguyên văn chữ đỏ, không làm hỏng cả câu hỏi. */
export const draw = (tex: string, block: boolean, into: HTMLElement) =>
  katex.render(tex, into, {
    displayMode: block,
    throwOnError: false,
    errorColor: "#b42318",
    strict: false,
    // Không cho công thức chèn liên kết, ảnh hay kiểu dáng từ bên ngoài.
    trust: false,
    maxSize: 10,
    maxExpand: 200,
  });
