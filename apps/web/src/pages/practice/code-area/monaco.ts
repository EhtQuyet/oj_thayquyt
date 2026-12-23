import type { LanguageCode } from "@thayquyt/contracts";
import { editor } from "monaco-editor/editor/editor.api";
import "monaco-editor/features/bracketMatching/register";
import "monaco-editor/features/caretOperations/register";
import "monaco-editor/features/clipboard/register";
import "monaco-editor/features/comment/register";
import "monaco-editor/features/cursorUndo/register";
import "monaco-editor/features/find/register";
import "monaco-editor/features/indentation/register";
import "monaco-editor/features/lineSelection/register";
import "monaco-editor/features/linesOperations/register";
import "monaco-editor/features/multicursor/register";
import "monaco-editor/features/toggleTabFocusMode/register";
import "monaco-editor/features/wordOperations/register";
import "monaco-editor/languages/definitions/cpp/register";
import "monaco-editor/languages/definitions/python/register";
import { type Engine, palette } from "./engine.ts";

const LANGUAGES: Record<LanguageCode, string> = { cpp17: "cpp", python3: "python" };
const hex = (color: string) => color.replace("#", "");

/** Monaco cho máy tính. Chỉ nạp những phần học sinh cần, không có gợi ý viết hộ code. */
export const mountMonaco: Engine = ({ host, value, language, label, onChange }) => {
  const c = palette(host);
  editor.defineTheme("thayquyt", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "", foreground: hex(c.text) },
      { token: "keyword", foreground: hex(c.keyword) },
      { token: "number", foreground: hex(c.number) },
      { token: "string", foreground: hex(c.string) },
      { token: "comment", foreground: hex(c.comment) },
      { token: "delimiter", foreground: hex(c.text) },
      { token: "operator", foreground: hex(c.text) },
    ],
    colors: {
      "editor.background": c.background,
      "editor.foreground": c.text,
      "editor.lineHighlightBackground": c.line,
      "editor.lineHighlightBorder": c.line,
      "editor.selectionBackground": c.guide,
      "editorCursor.foreground": c.number,
      "editorLineNumber.foreground": c.faint,
      "editorLineNumber.activeForeground": c.number,
      "editorIndentGuide.background1": c.guide,
      "editorWidget.background": c.line,
      "scrollbarSlider.background": c.guide,
    },
  });
  const view = editor.create(host, {
    value,
    language: LANGUAGES[language],
    theme: "thayquyt",
    ariaLabel: label,
    automaticLayout: true,
    fontFamily: c.font,
    fontSize: 15,
    lineHeight: 24,
    tabSize: 4,
    insertSpaces: true,
    detectIndentation: false,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    overviewRulerLanes: 0,
    padding: { top: 12, bottom: 12 },
    roundedSelection: false,
    bracketPairColorization: { enabled: false },
    cursorBlinking: "solid",
    contextmenu: false,
    // Trang phải cuộn tiếp được khi con trỏ đang ở trong ô code.
    scrollbar: { alwaysConsumeMouseWheel: false },
  });
  const changes = view.onDidChangeModelContent(() => onChange(view.getValue()));
  return () => {
    changes.dispose();
    view.getModel()?.dispose();
    view.dispose();
  };
};
