// Đóng gói tiến trình Node: gộp mã trong workspace, giữ thư viện ngoài ở node_modules.
import { build } from "esbuild";

await build({
  entryPoints: ["src/main.ts"],
  outfile: "dist/main.js",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node24",
  sourcemap: true,
  plugins: [
    {
      name: "thu-vien-ngoai",
      setup(b) {
        b.onResolve({ filter: /^[^./]/ }, (a) =>
          a.kind === "entry-point" || a.path.startsWith("@thayquyt/")
            ? undefined
            : { path: a.path, external: true },
        );
      },
    },
  ],
});
