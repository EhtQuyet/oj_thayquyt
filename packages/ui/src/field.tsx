import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

interface FieldProps {
  name: string;
  label: string;
  /** Chỉ dùng khi ngữ cảnh đã nói rõ ô này là gì; trình đọc màn hình vẫn đọc nhãn. */
  hideLabel?: boolean;
  hint?: ReactNode;
  error?: string;
}

const messageIds = ({ name, hint, error }: Pick<FieldProps, "name" | "hint" | "error">) =>
  [hint ? `${name}-goi-y` : "", error ? `${name}-loi` : ""].filter(Boolean).join(" ") || undefined;

function Messages({ name, hint, error }: Pick<FieldProps, "name" | "hint" | "error">) {
  return (
    <>
      {hint && (
        <p id={`${name}-goi-y`} className="mt-1 text-sm text-muc-nhat">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${name}-loi`} className="mt-1 text-sm text-but-do">
          {error}
        </p>
      )}
    </>
  );
}

export function TextField({
  name,
  label,
  hideLabel,
  hint,
  error,
  ...rest
}: FieldProps & Omit<InputHTMLAttributes<HTMLInputElement>, "name">) {
  return (
    <div>
      <label htmlFor={name} className={hideLabel ? "sr-only" : "mb-1 block "}>
        {label}
      </label>
      <input
        id={name}
        name={name}
        className="tq-o-nhap"
        aria-invalid={error ? true : undefined}
        aria-describedby={messageIds({ name, hint, error })}
        {...rest}
      />
      <Messages name={name} hint={hint} error={error} />
    </div>
  );
}

export function SelectField({
  name,
  label,
  hideLabel,
  hint,
  error,
  ...rest
}: FieldProps & Omit<SelectHTMLAttributes<HTMLSelectElement>, "name">) {
  return (
    <div>
      <label htmlFor={name} className={hideLabel ? "sr-only" : "mb-1 block "}>
        {label}
      </label>
      <select
        id={name}
        name={name}
        className="tq-o-nhap"
        aria-invalid={error ? true : undefined}
        aria-describedby={messageIds({ name, hint, error })}
        {...rest}
      />
      <Messages name={name} hint={hint} error={error} />
    </div>
  );
}

export function TextAreaField({
  name,
  label,
  hideLabel,
  hint,
  error,
  className = "",
  ...rest
}: FieldProps & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "name">) {
  return (
    <div>
      <label htmlFor={name} className={hideLabel ? "sr-only" : "mb-1 block "}>
        {label}
      </label>
      <textarea
        id={name}
        name={name}
        className={`tq-o-nhap py-2 ${className}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={messageIds({ name, hint, error })}
        {...rest}
      />
      <Messages name={name} hint={hint} error={error} />
    </div>
  );
}
