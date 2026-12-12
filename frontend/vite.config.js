import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
    // .env.local (and the shell) for the dev server's own settings; VITE_* values
    // reach the app through import.meta.env as usual.
    const local = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
    return {
        plugins: [
            tanstackRouter({
                target: 'react',
                autoCodeSplitting: true,
            }),
            react(),
            tailwindcss(),
        ],
        server: {
            port: Number(local.PORT) || 3000,
            fs: {
                // Allow serving the linked ../shared package
                allow: ['..'],
            },
            proxy: {
                // Same-origin API in development, as Caddy does in OpenShift
                '/api': {
                    target: local.BACKEND_URL || 'http://localhost:3001',
                    changeOrigin: true,
                },
            },
        },
        resolve: {
            tsconfigPaths: true,
        },
        build: {
            target: 'esnext',
        },
    };
});
