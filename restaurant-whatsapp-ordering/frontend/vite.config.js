import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true, // Bind to 0.0.0.0 & :: so both http://localhost:5173 and http://127.0.0.1:5173 work
    port: 5173,
    strictPort: true
  }
});
