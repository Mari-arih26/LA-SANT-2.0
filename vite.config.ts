import { defineConfig, type PluginOption } from 'vite';
import react from '@vitejs/plugin-react';

async function resolveTailwindPlugin(): Promise<PluginOption> {
  try {
    const mod = await import('@tailwindcss/vite');
    return mod.default();
  } catch {
    // Fallback offline cuando @tailwindcss/vite aún no se instala en el entorno:
    // reemplaza @import "tailwindcss"; por la hoja compilada exacta de utilidades.
    return {
      name: 'tailwind-offline-fallback',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('src/index.css')) {
          return code
            .replace('@import "tailwindcss";', '@import "./styles/tailwind-compiled.css";')
            .replace(/@theme\s*\{[\s\S]*?\}/m, '')
            .replace(/@layer base\s*\{([\s\S]*?)\n\}/m, '$1');
        }
        return null;
      },
    };
  }
}

export default defineConfig(async () => ({
  plugins: [react(), await resolveTailwindPlugin()],
}));
