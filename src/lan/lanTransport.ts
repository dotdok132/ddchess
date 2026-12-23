import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import {
  DEFAULT_LAN_PORT,
  LAN_WS_PATH,
  parseLanAddress,
  parseLanMessage,
  type DiscoveredLanRoom,
  type LanMessage,
  type LanNetworkAddress,
  type LanRelayErrorCode,
} from './lanProtocol';

export type LanTransportErrorCode =
  | 'timeout'
  | 'connection_failed'
  | 'mixed_content'
  | 'no_local_server'
  | 'invalid_address'
  | LanRelayErrorCode;

export class LanTransportError extends Error {
  code: LanTransportErrorCode;
  constructor(code: LanTransportErrorCode, message: string) {
    super(message);
    this.name = 'LanTransportError';
    this.code = code;
  }
}

interface LanChessNativePlugin {
  getNetworkInfo(): Promise<{ addresses: LanNetworkAddress[] }>;
  startHost(options: {
    port?: number;
    hostName?: string;
  }): Promise<{ port: number; addresses: LanNetworkAddress[] }>;
  stopHost(): Promise<void>;
  connect(options: {
    host: string;
    port?: number;
    path?: string;
  }): Promise<void>;
  disconnect(): Promise<void>;
  send(options: { payload: string }): Promise<void>;
  discoverRooms(options?: {
    timeoutMs?: number;
  }): Promise<{ rooms: DiscoveredLanRoom[] }>;
  addListener(
    eventName: 'peerConnected',
    listenerFunc: (info: { remoteAddress?: string }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'peerMessage',
    listenerFunc: (info: { payload: string }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'peerDisconnected',
    listenerFunc: (info: { reason?: string }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'lanError',
    listenerFunc: (info: { message?: string }) => void
  ): Promise<PluginListenerHandle>;
}

const LanChessNative = registerPlugin<LanChessNativePlugin>('LanChess');

export function isNativeLanAvailable(): boolean {
  return Capacitor.isNativePlatform();
}

export interface LanTransportHandlers {
  onMessage: (msg: LanMessage) => void;
  onPeerConnected: () => void;
  onPeerDisconnected: (reason?: string) => void;
  onError: (code: LanTransportErrorCode, message: string) => void;
}

export interface LanTransport {
  readonly isNative: boolean;
  getNetworkInfo(): Promise<{ port: number; addresses: LanNetworkAddress[] }>;
  discoverRooms(): Promise<DiscoveredLanRoom[]>;
  startHost(options: {
    port?: number;
    hostName: string;
  }): Promise<{ port: number; addresses: LanNetworkAddress[] }>;
  stopHost(): Promise<void>;
  connect(rawAddress: string): Promise<{ display: string }>;
  disconnect(): Promise<void>;
  send(msg: LanMessage): Promise<void>;
  destroy(): Promise<void>;
}

function createNativeTransport(handlers: LanTransportHandlers): LanTransport {
  let listenerHandles: PluginListenerHandle[] = [];

  const clearListeners = async () => {
    const handles = listenerHandles;
    listenerHandles = [];
    for (const h of handles) {
      try {
        await h.remove();
      } catch {
        // Ignore listener removal errors
      }
    }
  };

  const attachListeners = async () => {
    await clearListeners();
    listenerHandles.push(
      await LanChessNative.addListener('peerConnected', () => {
        handlers.onPeerConnected();
      })
    );
    listenerHandles.push(
      await LanChessNative.addListener('peerMessage', (ev) => {
        const msg = parseLanMessage(ev.payload);
        if (!msg) return;
        if (msg.type === 'relay_error') {
          handlers.onError(msg.code, msg.message);
          return;
        }
        handlers.onMessage(msg);
      })
    );
    listenerHandles.push(
      await LanChessNative.addListener('peerDisconnected', (ev) => {
        handlers.onPeerDisconnected(ev?.reason);
      })
    );
    listenerHandles.push(
      await LanChessNative.addListener('lanError', (ev) => {
        handlers.onError('connection_failed', ev?.message || 'LAN error');
      })
    );
  };

  return {
    isNative: true,

    async getNetworkInfo() {
      const res = await LanChessNative.getNetworkInfo();
      return {
        port: DEFAULT_LAN_PORT,
        addresses: Array.isArray(res?.addresses) ? res.addresses : [],
      };
    },

    async discoverRooms() {
      const res = await LanChessNative.discoverRooms({ timeoutMs: 1500 });
      return Array.isArray(res?.rooms) ? res.rooms : [];
    },

    async startHost({ port = DEFAULT_LAN_PORT, hostName }) {
      await attachListeners();
      try {
        const res = await LanChessNative.startHost({ port, hostName });
        return {
          port: res.port || port,
          addresses: Array.isArray(res.addresses) ? res.addresses : [],
        };
      } catch (err) {
        await clearListeners();
        throw new LanTransportError(
          'connection_failed',
          err instanceof Error ? err.message : 'Failed to start LAN host'
        );
      }
    },

    async stopHost() {
      await clearListeners();
      try {
        await LanChessNative.stopHost();
      } catch {
        // Ignore cleanup error
      }
    },

    async connect(rawAddress: string) {
      const parsed = parseLanAddress(rawAddress, DEFAULT_LAN_PORT);
      if (!parsed) {
        throw new LanTransportError('invalid_address', 'Invalid LAN address');
      }
      await attachListeners();
      try {
        await Promise.race([
          LanChessNative.connect({
            host: parsed.host,
            port: parsed.port,
            path: LAN_WS_PATH,
          }),
          new Promise<never>((_, reject) => {
            setTimeout(() => {
              reject(new LanTransportError('timeout', 'Connection timed out'));
            }, 7000);
          }),
        ]);
        return { display: parsed.display };
      } catch (err) {
        await clearListeners();
        try {
          await LanChessNative.disconnect();
        } catch {
          // Ignore
        }
        if (err instanceof LanTransportError) throw err;
        throw new LanTransportError(
          'connection_failed',
          err instanceof Error ? err.message : 'Connection failed'
        );
      }
    },

    async disconnect() {
      await clearListeners();
      try {
        await LanChessNative.disconnect();
      } catch {
        // Ignore
      }
    },

    async send(msg: LanMessage) {
      await LanChessNative.send({ payload: JSON.stringify(msg) });
    },

    async destroy() {
      await clearListeners();
      try {
        await LanChessNative.stopHost();
      } catch {
        // Ignore
      }
    },
  };
}

function createWebTransport(handlers: LanTransportHandlers): LanTransport {
  let socket: WebSocket | null = null;
  let manualClose = false;

  const closeSocket = () => {
    const ws = socket;
    socket = null;
    if (ws) {
      manualClose = true;
      try {
        if (
          ws.readyState === WebSocket.OPEN ||
          ws.readyState === WebSocket.CONNECTING
        ) {
          ws.close();
        }
      } catch {
        // Ignore
      }
    }
  };

  const fetchLanInfo = async (): Promise<{
    port: number;
    addresses: LanNetworkAddress[];
  }> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch('/api/lan-info', {
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new LanTransportError(
          'no_local_server',
          'Local LAN server is not running'
        );
      }
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new LanTransportError(
          'no_local_server',
          'Local LAN server is not running'
        );
      }
      const data = (await res.json()) as {
        ok?: boolean;
        port?: number;
        addresses?: LanNetworkAddress[];
      };
      if (!data?.ok) {
        throw new LanTransportError(
          'no_local_server',
          'Local LAN server is not running'
        );
      }
      return {
        port: data.port || DEFAULT_LAN_PORT,
        addresses: Array.isArray(data.addresses) ? data.addresses : [],
      };
    } catch (err) {
      if (err instanceof LanTransportError) throw err;
      throw new LanTransportError(
        'no_local_server',
        'Local LAN server is not running'
      );
    } finally {
      clearTimeout(timer);
    }
  };

  const bindRuntimeEvents = (ws: WebSocket) => {
    ws.onmessage = (ev) => {
      if (typeof ev.data !== 'string') return;
      const msg = parseLanMessage(ev.data);
      if (!msg) return;
      if (msg.type === 'relay_peer_connected') {
        handlers.onPeerConnected();
        return;
      }
      if (msg.type === 'relay_peer_disconnected') {
        handlers.onPeerDisconnected(msg.reason);
        return;
      }
      if (msg.type === 'relay_error') {
        handlers.onError(msg.code, msg.message);
        return;
      }
      handlers.onMessage(msg);
    };

    ws.onclose = () => {
      if (socket === ws) {
        socket = null;
      }
      if (!manualClose) {
        handlers.onPeerDisconnected('closed');
      }
    };

    ws.onerror = () => {
      if (!manualClose) {
        handlers.onError('connection_failed', 'WebSocket connection error');
      }
    };
  };

  return {
    isNative: false,

    async getNetworkInfo() {
      return fetchLanInfo();
    },

    async discoverRooms() {
      // Browser pages cannot send raw UDP broadcasts; discovery is supported on Android APK
      return [];
    },

    async startHost({ hostName }) {
      closeSocket();
      const info = await fetchLanInfo();
      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${wsProtocol}//${window.location.host}${LAN_WS_PATH}`;

      manualClose = false;
      const ws = new WebSocket(wsUrl);
      socket = ws;

      return new Promise<{ port: number; addresses: LanNetworkAddress[] }>(
        (resolve, reject) => {
          let settled = false;
          const timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            closeSocket();
            reject(new LanTransportError('timeout', 'Host registration timed out'));
          }, 7000);

          ws.onopen = () => {
            ws.send(JSON.stringify({ type: 'relay_host', hostName }));
          };

          ws.onmessage = (ev) => {
            if (typeof ev.data !== 'string') return;
            const msg = parseLanMessage(ev.data);
            if (!msg) return;
            if (!settled && msg.type === 'relay_hosted') {
              settled = true;
              clearTimeout(timer);
              bindRuntimeEvents(ws);
              resolve({
                port: msg.port || info.port,
                addresses:
                  Array.isArray(msg.addresses) && msg.addresses.length > 0
                    ? msg.addresses
                    : info.addresses,
              });
              return;
            }
            if (!settled && msg.type === 'relay_error') {
              settled = true;
              clearTimeout(timer);
              closeSocket();
              reject(new LanTransportError(msg.code, msg.message));
            }
          };

          ws.onerror = () => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            closeSocket();
            reject(
              new LanTransportError('no_local_server', 'Local LAN relay unavailable')
            );
          };

          ws.onclose = () => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            reject(
              new LanTransportError('no_local_server', 'Local LAN relay closed')
            );
          };
        }
      );
    },

    async stopHost() {
      closeSocket();
    },

    async connect(rawAddress: string) {
      const parsed = parseLanAddress(rawAddress, DEFAULT_LAN_PORT);
      if (!parsed) {
        throw new LanTransportError('invalid_address', 'Invalid LAN address');
      }

      closeSocket();
      manualClose = false;

      let ws: WebSocket;
      try {
        ws = new WebSocket(parsed.wsUrl);
      } catch (err) {
        const isMixed =
          window.location.protocol === 'https:' && parsed.protocol === 'ws';
        throw new LanTransportError(
          isMixed ? 'mixed_content' : 'connection_failed',
          err instanceof Error ? err.message : 'Failed to open WebSocket'
        );
      }
      socket = ws;

      return new Promise<{ display: string }>((resolve, reject) => {
        let settled = false;
        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          closeSocket();
          reject(new LanTransportError('timeout', 'Connection timed out'));
        }, 7000);

        ws.onopen = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          bindRuntimeEvents(ws);
          resolve({ display: parsed.display });
        };

        ws.onerror = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          closeSocket();
          const isMixed =
            window.location.protocol === 'https:' && parsed.protocol === 'ws';
          reject(
            new LanTransportError(
              isMixed ? 'mixed_content' : 'connection_failed',
              'Could not connect to host'
            )
          );
        };

        ws.onclose = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          reject(
            new LanTransportError('connection_failed', 'Connection closed')
          );
        };
      });
    },

    async disconnect() {
      closeSocket();
    },

    async send(msg: LanMessage) {
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        throw new LanTransportError('connection_failed', 'Not connected');
      }
      socket.send(JSON.stringify(msg));
    },

    async destroy() {
      closeSocket();
    },
  };
}

export function createLanTransport(
  handlers: LanTransportHandlers
): LanTransport {
  return isNativeLanAvailable()
    ? createNativeTransport(handlers)
    : createWebTransport(handlers);
}
