/** Logo của ThayQuyt, có viền trắng sẵn nên đặt được trên nền sáng lẫn nền tối. Nơi dùng tự đặt tên bằng chữ. */
export function Logo({ size = 44, name = "" }: { size?: number; name?: string }) {
  return (
    <>
      <img src="/bieu-tuong.webp" alt="" width={size} height={size} />
      <img src="/logo.webp" alt="" width={size * 2.4} height={size} className={name} />
    </>
  );
}
