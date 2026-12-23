import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { cpp } from "@codemirror/lang-cpp";
import { python } from "@codemirror/lang-python";
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from "@codemirror/language";
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { type Engine, palette } from "./engine.ts";

/** CodeMirror cho màn cảm ứng nhỏ, nơi Monaco không chạy tốt. */
export const mountCodeMirror: Engine = ({ host, value, language, label, onChange }) => {
  const c = palette(host);
  const theme = EditorView.theme(
    {
      "&": { height: "100%", color: c.text, backgroundColor: c.background },
      // Từ 16px trở lên thì Safari trên iPhone không tự phóng to trang khi chạm.
      ".cm-scroller": { fontFamily: c.font, fontSize: "16px", lineHeight: "1.6" },
      ".cm-gutters": { color: c.faint, backgroundColor: c.background, border: "0" },
      ".cm-activeLine": { backgroundColor: c.line },
      ".cm-cursor": { borderLeft: `2px solid ${c.number}` },
      "&.cm-focused .cm-selectionBackground, .cm-selectionBackground": {
        backgroundColor: c.guide,
      },
    },
    { dark: true },
  );
  const colors = HighlightStyle.define([
    { tag: [tags.keyword, tags.typeName, tags.processingInstruction], color: c.keyword },
    { tag: [tags.number, tags.bool], color: c.number },
    { tag: tags.string, color: c.string },
    { tag: tags.comment, color: c.comment },
    { tag: tags.function(tags.variableName), color: c.name },
  ]);
  const view = new EditorView({
    parent: host,
    doc: value,
    extensions: [
      lineNumbers(),
      history(),
      drawSelection(),
      highlightActiveLine(),
      bracketMatching(),
      indentOnInput(),
      indentUnit.of("    "),
      language === "cpp17" ? cpp() : python(),
      theme,
      syntaxHighlighting(colors),
      keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
      EditorView.contentAttributes.of({
        "aria-label": label,
        autocapitalize: "off",
        autocorrect: "off",
        spellcheck: "false",
      }),
      EditorView.updateListener.of((u) => {
        if (u.docChanged) onChange(u.state.doc.toString());
      }),
    ],
  });
  return () => view.destroy();
};
