import type { TextareaHTMLAttributes } from "react";
import { CodeLines } from "./code.tsx";

interface Props extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value"> {
  label: string;
  value: string;
}

/** Ô gõ code ngắn có tô màu: chữ thật trong suốt nằm đúng trên lớp đã tô. Đặt trong .tq-dem. */
export function CodeEditor({ label, value, ...rest }: Props) {
  return (
    <div className="tq-soan-code">
      <div>
        <div aria-hidden="true">
          <CodeLines code={value} />
        </div>
        <textarea
          aria-label={label}
          value={value}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          wrap="off"
          {...rest}
        />
      </div>
    </div>
  );
}
