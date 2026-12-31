import { existsSync } from "node:fs";

// Chỉ dùng cho `pnpm dev`. Không truyền --env-file cho node: ở chế độ theo dõi, Node trên Windows
// theo dõi luôn cả thư mục chứa .env, nên thư viện bị quét virus cũng làm máy chấm khởi động lại.
const env = new URL("../../../.env", import.meta.url);
if (existsSync(env)) process.loadEnvFile(env);
await import("./main.ts");
