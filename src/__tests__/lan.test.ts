import http from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_LAN_PORT,
  LAN_WS_PATH,
  classifyIpv4Address,
  parseLanAddress,
  parseLanMessage,
} from '../lan/lanProtocol';
import { attachLanRelay } from '../../scripts/lan-ws-core.mjs';

function openWs(url: string): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.addEventListener('open', () => resolve(ws), { once: true });
    ws.addEventListener('error', () => reject(new Error('WS error')), {
      once: true,
    });
  });
}

function createWsQueue(ws: WebSocket) {
  const queue: Array<Record<string, unknown>> = [];
  const waiters: Array<(msg: Record<string, unknown>) => void> = [];

  ws.addEventListener('message', (ev) => {
    const parsed = JSON.parse(String(ev.data)) as Record<string, unknown>;
    const waiter = waiters.shift();
    if (waiter) {
      waiter(parsed);
    } else {
      queue.push(parsed);
    }
  });

  return {
    next(): Promise<Record<string, unknown>> {
      const queued = queue.shift();
      if (queued) return Promise.resolve(queued);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          const idx = waiters.indexOf(onMsg);
          if (idx >= 0) waiters.splice(idx, 1);
          reject(new Error('Timed out waiting for WS message'));
        }, 3000);
        const onMsg = (msg: Record<string, unknown>) => {
          clearTimeout(timer);
          resolve(msg);
        };
        waiters.push(onMsg);
      });
    },
  };
}

function waitForClose(ws: WebSocket): Promise<void> {
  if (ws.readyState === WebSocket.CLOSED) return Promise.resolve();
  return new Promise((resolve) => {
    ws.addEventListener('close', () => resolve(), { once: true });
  });
}

describe('LAN protocol helpers', () => {
  it('parses IPv4, Radmin VPN, ports, URLs, IPv6, and ?join= invite links', () => {
    expect(parseLanAddress('26.12.34.56')).toEqual({
      host: '26.12.34.56',
      port: DEFAULT_LAN_PORT,
      protocol: 'ws',
      wsUrl: `ws://26.12.34.56:${DEFAULT_LAN_PORT}${LAN_WS_PATH}`,
      display: `26.12.34.56:${DEFAULT_LAN_PORT}`,
    });

    expect(parseLanAddress('192.168.1.42:9000')).toEqual({
      host: '192.168.1.42',
      port: 9000,
      protocol: 'ws',
      wsUrl: `ws://192.168.1.42:9000${LAN_WS_PATH}`,
      display: '192.168.1.42:9000',
    });

    expect(
      parseLanAddress('http://26.10.20.30:8765/?join=26.10.20.30%3A8765')
    ).toEqual({
      host: '26.10.20.30',
      port: 8765,
      protocol: 'ws',
      wsUrl: `ws://26.10.20.30:8765${LAN_WS_PATH}`,
      display: '26.10.20.30:8765',
    });

    expect(parseLanAddress('wss://my-host.local:8443/custom')).toEqual({
      host: 'my-host.local',
      port: 8443,
      protocol: 'wss',
      wsUrl: `wss://my-host.local:8443${LAN_WS_PATH}`,
      display: 'my-host.local:8443',
    });

    expect(parseLanAddress('[::1]:8765')).toEqual({
      host: '::1',
      port: 8765,
      protocol: 'ws',
      wsUrl: `ws://[::1]:8765${LAN_WS_PATH}`,
      display: '[::1]:8765',
    });

    expect(parseLanAddress('')).toBeNull();
    expect(parseLanAddress('26.1.2.3:99999')).toBeNull();
    expect(parseLanAddress('ftp://26.1.2.3')).toBeNull();
    expect(parseLanAddress('bad host name')).toBeNull();
  });

  it('classifies Radmin VPN, Tailscale VPN, and LAN IPv4 addresses', () => {
    expect(classifyIpv4Address('26.45.120.8', 'Ethernet 2')).toEqual({
      kind: 'vpn',
      label: 'Radmin VPN',
    });
    expect(classifyIpv4Address('100.80.12.3', 'tailscale0')).toEqual({
      kind: 'vpn',
      label: 'Tailscale VPN',
    });
    expect(classifyIpv4Address('192.168.0.15', 'wlan0')).toEqual({
      kind: 'lan',
      label: 'LAN',
    });
    expect(classifyIpv4Address('10.8.0.2', 'tun0')).toEqual({
      kind: 'vpn',
      label: 'VPN',
    });
  });

  it('validates LAN JSON messages safely', () => {
    expect(
      parseLanMessage(
        JSON.stringify({
          type: 'move',
          gameId: 'lan-1',
          ply: 1,
          from: 'e2',
          to: 'e4',
        })
      )?.type
    ).toBe('move');

    expect(parseLanMessage('not-json')).toBeNull();
    expect(parseLanMessage(JSON.stringify({ type: 'unknown_event' }))).toBeNull();
    expect(parseLanMessage(JSON.stringify({ foo: 'bar' }))).toBeNull();
  });
});

describe('LAN WebSocket relay server integration', () => {
  let server: http.Server | null = null;
  let relay: ReturnType<typeof attachLanRelay> | null = null;
  const openSockets: WebSocket[] = [];

  afterEach(async () => {
    for (const ws of openSockets) {
      try {
        ws.close();
      } catch {
        // Ignore
      }
    }
    openSockets.length = 0;
    relay?.close();
    relay = null;
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
      server = null;
    }
  });

  async function startTestServer(): Promise<string> {
    server = http.createServer();
    relay = attachLanRelay(server, { allowRootUpgrade: false });
    await new Promise<void>((resolve) => {
      server!.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Unexpected server address');
    }
    return `ws://127.0.0.1:${addr.port}${LAN_WS_PATH}`;
  }

  it('pairs host and guest, relays moves/offers, rejects 3rd peer, and handles disconnects', async () => {
    const wsUrl = await startTestServer();

    // Guest before host -> no_host error
    const earlyGuest = await openWs(wsUrl);
    openSockets.push(earlyGuest);
    const earlyQ = createWsQueue(earlyGuest);
    earlyGuest.send(JSON.stringify({ type: 'hello', protocolVersion: 1, name: 'Early' }));
    const noHostMsg = await earlyQ.next();
    expect(noHostMsg).toMatchObject({ type: 'relay_error', code: 'no_host' });
    await waitForClose(earlyGuest);

    // Host creates room
    const host = await openWs(wsUrl);
    openSockets.push(host);
    const hostQ = createWsQueue(host);
    host.send(JSON.stringify({ type: 'relay_host', hostName: 'Alice' }));
    const hosted = await hostQ.next();
    expect(hosted.type).toBe('relay_hosted');

    // Guest joins room
    const guest = await openWs(wsUrl);
    openSockets.push(guest);
    const guestQ = createWsQueue(guest);
    guest.send(JSON.stringify({ type: 'hello', protocolVersion: 1, name: 'Bob' }));

    const peerConn = await hostQ.next();
    expect(peerConn.type).toBe('relay_peer_connected');
    const helloAtHost = await hostQ.next();
    expect(helloAtHost).toMatchObject({ type: 'hello', name: 'Bob' });

    // Host sends welcome -> Guest receives it
    host.send(
      JSON.stringify({
        type: 'welcome',
        protocolVersion: 1,
        hostName: 'Alice',
        hostColor: 'w',
        timeControlId: 'blitz5',
        initialFen: 'startpos',
        gameId: 'lan-42',
      })
    );
    const welcome = await guestQ.next();
    expect(welcome).toMatchObject({
      type: 'welcome',
      hostName: 'Alice',
      hostColor: 'w',
      gameId: 'lan-42',
    });

    // Host move -> Guest receives it
    host.send(
      JSON.stringify({
        type: 'move',
        gameId: 'lan-42',
        ply: 1,
        from: 'e2',
        to: 'e4',
      })
    );
    expect(await guestQ.next()).toMatchObject({
      type: 'move',
      from: 'e2',
      to: 'e4',
    });

    // Guest draw offer -> Host receives it
    guest.send(JSON.stringify({ type: 'draw_offer', gameId: 'lan-42' }));
    expect(await hostQ.next()).toMatchObject({
      type: 'draw_offer',
      gameId: 'lan-42',
    });

    // Third peer -> room_full
    const third = await openWs(wsUrl);
    openSockets.push(third);
    const thirdQ = createWsQueue(third);
    third.send(JSON.stringify({ type: 'hello', protocolVersion: 1, name: 'Eve' }));
    expect(await thirdQ.next()).toMatchObject({
      type: 'relay_error',
      code: 'room_full',
    });
    await waitForClose(third);

    // Guest disconnects -> Host notified
    guest.close();
    expect(await hostQ.next()).toMatchObject({ type: 'relay_peer_disconnected' });
  });
});
