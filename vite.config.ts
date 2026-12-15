import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(() => {
  const initial = new Set<string>();
  return {
    plugins: [react(), tailwindcss()],
    build: {
      rollupOptions: {
        output: {
          onlyExplicitManualChunks: true,
          manualChunks(id, { getModuleIds, getModuleInfo }) {
            if (!initial.size) {
              const pending = [...getModuleIds()].filter(file => file.endsWith('/src/mount.tsx'));
              for (const file of pending) {
                if (initial.has(file)) continue;
                initial.add(file);
                pending.push(...(getModuleInfo(file)?.importedIds ?? []));
              }
            }
            if (!initial.has(id)) return;
            if (id.includes('commonjsHelpers') || /\/node_modules\/(?:react|react-dom|scheduler|zustand)\//.test(id)) return 'react-vendor';
            if (/\/src\/data\//.test(id)) return 'world-data';
            if (/\/src\/(?:engine|audio|utils)\//.test(id)) return 'world-rules';
          },
        },
      },
    },
    server: {
      port: 5173,
      open: false,
    },
  };
});
