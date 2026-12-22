import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

/** 版本號（package.json）：建置時注入成 __APP_VERSION__（src/core/version.ts） */
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: {
    // 兩個頁面：模擬器（index.html）與機制教學（guide.html）
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        guide: fileURLToPath(new URL('./guide.html', import.meta.url)),
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 120_000,
    // 一次跑一個檔案：legacy 對照要載入 jsdom，和其他檔平行時在部分 Windows 環境會極慢
    fileParallelism: false,
  },
});
