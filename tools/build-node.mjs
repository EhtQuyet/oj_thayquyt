// Đóng gói tiến trình Node: gộp mã trong workspace, giữ thư viện ngoài ở node_modules.
import { readFile } from "node:fs/promises";
import { builtinModules } from "node:module";
import { build } from "esbuild";

const { dependencies = {} } = JSON.parse(await readFile("package.json", "utf8"));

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
        b.onResolve({ filter: /^[^./]/ }, (a) => {
          if (a.kind === "entry-point" || a.path.startsWith("@thayquyt/")) return undefined;
          const [first, second] = a.path.split("/");
          const name = first.startsWith("@") ? `${first}/${second}` : first;
          // Image chỉ cài thư viện khai trong package.json của app. Mã gộp từ packages/ dùng thư viện
          // mà app không khai thì ở máy vẫn chạy, lên image mới hỏng.
          if (
            !a.path.startsWith("node:") &&
            !builtinModules.includes(name) &&
            !dependencies[name]
          ) {
            return { errors: [{ text: `Thêm "${name}" vào dependencies của app này` }] };
          }
          return { path: a.path, external: true };
        });
      },
    },
  ],
});
