import { defineConfig, loadEnv } from 'vite';

// Local dev mounts the same api/ handlers Vercel runs in prod.
// loadEnv keeps SARVAM_* strictly on Node's process.env (never exposed to browser bundle).
export default defineConfig(({ mode }) => {
  const loaded = loadEnv(mode, process.cwd(), '');
  for (const [k, v] of Object.entries(loaded)) {
    if ((k.startsWith('SARVAM_') || k.startsWith('SMOKE_')) && process.env[k] === undefined) {
      // Defensive strip in case a key was wrapped in literal quotes in .env
      process.env[k] = v.replace(/^["']|["']$/g, '').trim();
    }
  }
  return {
    server: { port: 5173 },
    build: { target: 'es2022', chunkSizeWarningLimit: 900 },
    plugins: [
      {
        name: 'api-dev',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            if (!req.url?.startsWith('/api/')) return next();
            try {
              const mod = await server.ssrLoadModule(req.url.startsWith('/api/conductor') ? '/api/conductor.ts' : '/api/turn.ts');
              await mod.default(req, res);
            } catch (e) {
              res.statusCode = 500;
              res.end(JSON.stringify({ error: String(e) }));
            }
          });
        },
      },
    ],
  };
});
