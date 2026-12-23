export function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Thiếu DATABASE_URL. Chép .env.example thành .env trước.");
  return url;
}
