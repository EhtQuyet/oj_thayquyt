import { AwsClient } from "aws4fetch";

/** Kho tệp tương thích S3. Bucket luôn đóng: chỉ đọc được bằng link ký sẵn. */
export interface FileStorage {
  put(key: string, body: Uint8Array<ArrayBuffer>, type: string): Promise<void>;
  /** Tệp không còn thì coi như đã xoá. */
  remove(key: string): Promise<void>;
  link(key: string, options: { name: string; type: string; seconds: number }): Promise<string>;
}

const TIMEOUT_MS = 20_000;

/** RFC 6266: tên có dấu đi trong filename*, trình duyệt cũ thì dùng tên chung. */
export const disposition = (type: string, name: string) =>
  `${type.startsWith("image/") ? "inline" : "attachment"}; filename="tep"; filename*=UTF-8''${encodeURIComponent(
    name,
  ).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`;

/** null khi chưa cấu hình kho. Cấu hình dở dang thì báo ngay lúc khởi động. */
export function storageFromEnv(env: NodeJS.ProcessEnv): FileStorage | null {
  const { STORAGE_ENDPOINT: endpoint, STORAGE_BUCKET: bucket } = env;
  const { STORAGE_ACCESS_KEY: accessKeyId, STORAGE_SECRET_KEY: secretAccessKey } = env;
  if (!endpoint) return null;
  if (!bucket || !accessKeyId || !secretAccessKey) {
    throw new Error("Cấu hình kho tệp thiếu biến STORAGE_*. Xem .env.example.");
  }
  const client = new AwsClient({
    accessKeyId,
    secretAccessKey,
    service: "s3",
    region: env.STORAGE_REGION || "us-east-1",
    retries: 1,
  });
  const address = (base: string, key: string) =>
    new URL(`${base.replace(/\/+$/, "")}/${bucket}/${key}`);
  async function send(method: string, key: string, init: RequestInit = {}) {
    const response = await client.fetch(address(endpoint as string, key).href, {
      ...init,
      method,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await response.arrayBuffer();
    if (!response.ok && !(method === "DELETE" && response.status === 404)) {
      throw new Error(`Kho tệp trả ${response.status} cho ${method}`);
    }
  }
  return {
    put: (key, body, type) => send("PUT", key, { body, headers: { "Content-Type": type } }),
    remove: (key) => send("DELETE", key),
    async link(key, { name, type, seconds }) {
      // Địa chỉ trình duyệt dùng có thể khác địa chỉ nội bộ của API, và chữ ký gắn với địa chỉ.
      const url = address(env.STORAGE_PUBLIC_URL || endpoint, key);
      url.searchParams.set("X-Amz-Expires", String(seconds));
      url.searchParams.set("response-content-type", type);
      url.searchParams.set("response-content-disposition", disposition(type, name));
      return (await client.sign(url.href, { aws: { signQuery: true } })).url;
    },
  };
}
