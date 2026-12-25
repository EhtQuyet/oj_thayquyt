const URLS = /(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]])/;

/** Chữ thường, chỉ riêng địa chỉ web thì bấm được. Dùng cho bài do người của ThayQuyt viết. */
export function LinkedText({ children }: { children: string }) {
  return (
    <div className="tq-doc whitespace-pre-line wrap-anywhere">
      {children.split(URLS).map((part, i) =>
        i % 2 === 1 ? (
          <a key={i} href={part} target="_blank" rel="noreferrer">
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </div>
  );
}
