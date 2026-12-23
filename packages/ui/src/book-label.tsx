/** Bìa vở có nhãn, tự điền theo điều học sinh đang gõ. Chỉ để trang trí: thông tin đã có trong form. */
export function BookLabel({ name, level }: { name: string; level: string }) {
  return (
    <div aria-hidden="true" className="tq-bia">
      <dl className="tq-nhan">
        <dt>Tên</dt>
        <dd>{name}</dd>
        <dt>Cấp học</dt>
        <dd>{level}</dd>
        <dt>Vở</dt>
        <dd>Tin học</dd>
      </dl>
    </div>
  );
}
