import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import {
  DEFAULT_LAN_PORT,
  attachLanRelay,
  handleLanInfoRequest,
} from './scripts/lan-ws-core.mjs';

function ddchessLanPlugin(): Plugin {
  const setupServer = (
    middlewares: { use: (path: string, handler: (req: any, res: any) => void) => void },
    httpServer: any,
    fallbackPort: number
  ) => {
    let relay: ReturnType<typeof attachLanRelay> | null = null;
    if (httpServer) {
      relay = attachLanRelay(httpServer, {
        allowRootUpgrade: false,
        port: fallbackPort,
      });
      httpServer.on('close', () => {
        relay?.close();
        relay = null;
      });
    }

    middlewares.use('/api/lan-info', (req, res) => {
      const addr = httpServer?.address?.();
      const port =
        addr && typeof addr === 'object' && addr.port
          ? addr.port
          : fallbackPort;
      handleLanInfoRequest(req, res, port);
    });
  };

  return {
    name: 'ddchess-lan-relay',
    configureServer(server) {
      setupServer(
        server.middlewares,
        server.httpServer,
        server.config.server.port || 5173
      );
    },
    configurePreviewServer(server) {
      setupServer(
        server.middlewares,
        server.httpServer,
        server.config.preview.port || DEFAULT_LAN_PORT
      );
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), ddchessLanPlugin()],
  test: {
    environment: 'node',
    include: ['src/__tests__/**/*.test.ts'],
  },
});
