/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Vitest blanks CSS imports by default; the exporter inlines lesson.css, so tests need the real file.
  test: { css: { include: [/lesson\.css/] } },
})
