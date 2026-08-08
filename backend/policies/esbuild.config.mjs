import { build } from "esbuild";

await build({
  entryPoints: ["dist-tsc/index.js"],
  bundle: true,
  platform: "node",
  target: "node24",
  format: "cjs",
  outfile: "dist/index.js",
  sourcemap: true,
  minify: true,
  external: [
    "pg-native",
    "pg-query-stream",
    "pg-cloudflare",
    "@nestjs/microservices",
    "@nestjs/websockets",
    "@nestjs/platform-socket.io",
  ],
});
