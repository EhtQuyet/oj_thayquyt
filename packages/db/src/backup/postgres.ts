import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { Client } from "pg";

/** Nơi chạy pg_dump và pg_restore: ngay trên máy, hoặc trong container đang chạy PostgreSQL. */
export interface Place {
  url: string;
  container?: string;
}

/** Mật khẩu đi qua biến môi trường, không nằm trong dòng lệnh để người khác trên máy không đọc được. */
export function pgTool({ url, container }: Place, tool: string, args: string[]) {
  const { hostname, port, username, password, pathname, searchParams } = new URL(url);
  const PG = {
    // Trong container thì PostgreSQL ở ngay cổng gốc, không phải cổng mở ra ngoài.
    PGHOST: container ? "127.0.0.1" : hostname,
    PGPORT: container ? "5432" : port || "5432",
    PGUSER: decodeURIComponent(username),
    PGPASSWORD: decodeURIComponent(password),
    PGDATABASE: decodeURIComponent(pathname.slice(1)),
    PGSSLMODE: searchParams.get("sslmode") ?? "prefer",
  };
  const [command, argv] = container
    ? [
        "docker",
        [
          ...["exec", "-i"],
          ...Object.keys(PG).flatMap((name) => ["-e", name]),
          ...[container, tool, ...args],
        ],
      ]
    : [tool, args];
  return spawn(command, argv, {
    env: { ...process.env, ...PG },
    stdio: ["pipe", "pipe", "inherit"],
  });
}

export async function finished(child: ChildProcess, name: string) {
  if (child.exitCode === null) await once(child, "close");
  if (child.exitCode !== 0) throw new Error(`${name} dừng với mã ${child.exitCode}`);
}

/** Số dòng của từng bảng, để so bản khôi phục với bản gốc. */
export async function countRows(client: Client): Promise<Record<string, number>> {
  const { rows: tables } = await client.query<{ name: string }>(
    `select format('%I.%I', schemaname, tablename) as name from pg_tables
     where schemaname not in ('pg_catalog', 'information_schema') order by 1`,
  );
  const counts: Record<string, number> = {};
  for (const { name } of tables) {
    const { rows } = await client.query<{ n: string }>(`select count(*) as n from ${name}`);
    counts[name] = Number(rows[0]?.n);
  }
  return counts;
}

export async function withClient<T>(url: string, use: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: url, connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    return await use(client);
  } finally {
    await client.end();
  }
}
