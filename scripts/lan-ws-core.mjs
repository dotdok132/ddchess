import crypto from 'node:crypto';
import dgram from 'node:dgram';
import os from 'node:os';

export const DEFAULT_LAN_PORT = 8765;
export const LAN_WS_PATH = '/ddchess-lan';
export const LAN_DISCOVERY_PORT = 41234;
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_FRAME_BYTES = 256 * 1024;

export function classifyIpv4Address(ip, ifaceName = '') {
  const cleanIp = String(ip || '').trim();
  const iface = String(ifaceName || '').trim();
  const octets = cleanIp.split('.').map((p) => Number(p));
  const first = octets[0] ?? -1;
  const second = octets[1] ?? -1;

  if (first === 26 || /radmin/i.test(iface)) {
    return { kind: 'vpn', label: 'Radmin VPN' };
  }
  if ((first === 100 && second >= 64 && second <= 127) || /tailscale/i.test(iface)) {
    return { kind: 'vpn', label: 'Tailscale VPN' };
  }
  if (/(tun|tap|wg|zt|zerotier|vpn|hamachi)/i.test(iface)) {
    return { kind: 'vpn', label: 'VPN' };
  }
  if (
    (first === 192 && second === 168) ||
    first === 10 ||
    (first === 172 && second >= 16 && second <= 31)
  ) {
    return { kind: 'lan', label: 'LAN' };
  }
  return { kind: 'other', label: iface || 'IP' };
}

export function getLocalNetworkAddresses() {
  const ifaces = os.networkInterfaces();
  const results = [];
  const seen = new Set();

  for (const [ifaceName, addrs] of Object.entries(ifaces)) {
    if (!Array.isArray(addrs)) continue;
    for (const info of addrs) {
      if (!info || info.family !== 'IPv4' || info.internal) continue;
      if (!info.address || info.address === '127.0.0.1' || seen.has(info.address)) {
        continue;
      }
      seen.add(info.address);
      const { kind, label } = classifyIpv4Address(info.address, ifaceName);
      results.push({
        ip: info.address,
        iface: ifaceName,
        kind,
        label,
      });
    }
  }

  const order = { vpn: 0, lan: 1, other: 2 };
  results.sort((a, b) => {
    const diff = order[a.kind] - order[b.kind];
    if (diff !== 0) return diff;
    return a.ip.localeCompare(b.ip);
  });

  return results;
}

export function encodeWsFrame(opcode, payloadBuffer) {
  const payload = Buffer.isBuffer(payloadBuffer)
    ? payloadBuffer
    : Buffer.from(payloadBuffer || '');
  const len = payload.length;

  let header;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }

  return Buffer.concat([header, payload]);
}

export class WsPeer {
  constructor(socket, onMessage, onClose) {
    this.socket = socket;
    this.onMessage = onMessage;
    this.onClose = onClose;
    this.buffer = Buffer.alloc(0);
    this.closed = false;
    this.fragmentChunks = [];
    this.fragmentOpcode = 0;

    socket.setNoDelay(true);

    socket.on('data', (chunk) => {
      this._handleData(chunk);
    });
    socket.on('error', () => {
      this._finishClose();
    });
    socket.on('close', () => {
      this._finishClose();
    });
    socket.on('end', () => {
      this._finishClose();
    });
  }

  static performHandshake(req, socket, head) {
    const key = req.headers['sec-websocket-key'];
    if (!key || typeof key !== 'string') {
      socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return false;
    }

    const accept = crypto
      .createHash('sha1')
      .update(key.trim() + WS_GUID)
      .digest('base64');

    const headers = [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${accept}`,
      '',
      '',
    ];
    socket.write(headers.join('\r\n'));

    if (head && head.length > 0) {
      socket.emit('data', head);
    }
    return true;
  }

  sendText(text) {
    if (this.closed || this.socket.destroyed) return;
    try {
      const frame = encodeWsFrame(0x1, Buffer.from(String(text), 'utf8'));
      this.socket.write(frame);
    } catch {
      this._finishClose();
    }
  }

  sendJson(obj) {
    this.sendText(JSON.stringify(obj));
  }

  close(code = 1000, reason = '') {
    if (this.closed) return;
    this.closed = true;
    try {
      if (!this.socket.destroyed) {
        const reasonBuf = Buffer.from(reason, 'utf8');
        const payload = Buffer.allocUnsafe(2 + reasonBuf.length);
        payload.writeUInt16BE(code, 0);
        reasonBuf.copy(payload, 2);
        this.socket.write(encodeWsFrame(0x8, payload));
        this.socket.end();
      }
    } catch {
      // Ignore socket write errors during close
    }
    this.onClose?.();
  }

  _finishClose() {
    if (this.closed) return;
    this.closed = true;
    try {
      if (!this.socket.destroyed) {
        this.socket.destroy();
      }
    } catch {
      // Ignore
    }
    this.onClose?.();
  }

  _handleData(chunk) {
    if (this.closed) return;
    this.buffer =
      this.buffer.length === 0 ? chunk : Buffer.concat([this.buffer, chunk]);

    while (this.buffer.length >= 2) {
      const byte0 = this.buffer[0];
      const byte1 = this.buffer[1];
      const fin = (byte0 & 0x80) !== 0;
      const opcode = byte0 & 0x0f;
      const masked = (byte1 & 0x80) !== 0;
      let payloadLen = byte1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (this.buffer.length < 4) return;
        payloadLen = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (this.buffer.length < 10) return;
        const bigLen = this.buffer.readBigUInt64BE(2);
        if (bigLen > BigInt(MAX_FRAME_BYTES)) {
          this.close(1009, 'Frame too large');
          return;
        }
        payloadLen = Number(bigLen);
        offset = 10;
      }

      if (payloadLen > MAX_FRAME_BYTES) {
        this.close(1009, 'Frame too large');
        return;
      }

      const maskLen = masked ? 4 : 0;
      const totalLen = offset + maskLen + payloadLen;
      if (this.buffer.length < totalLen) return;

      let payload = this.buffer.subarray(offset + maskLen, totalLen);
      if (masked) {
        const maskKey = this.buffer.subarray(offset, offset + 4);
        const unmasked = Buffer.allocUnsafe(payloadLen);
        for (let i = 0; i < payloadLen; i++) {
          unmasked[i] = payload[i] ^ maskKey[i & 3];
        }
        payload = unmasked;
      }

      this.buffer = this.buffer.subarray(totalLen);

      if (opcode === 0x8) {
        // Close frame
        this.close(1000, 'Normal closure');
        return;
      }

      if (opcode === 0x9) {
        // Ping -> reply Pong
        if (!this.socket.destroyed) {
          this.socket.write(encodeWsFrame(0xA, payload));
        }
        continue;
      }

      if (opcode === 0xA) {
        // Pong
        continue;
      }

      if (opcode === 0x0) {
        // Continuation
        this.fragmentChunks.push(payload);
        if (fin) {
          const full = Buffer.concat(this.fragmentChunks);
          const origOpcode = this.fragmentOpcode;
          this.fragmentChunks = [];
          this.fragmentOpcode = 0;
          if (origOpcode === 0x1) {
            this.onMessage?.(full.toString('utf8'));
          }
        }
        continue;
      }

      if (opcode === 0x1 || opcode === 0x2) {
        if (!fin) {
          this.fragmentOpcode = opcode;
          this.fragmentChunks = [payload];
          continue;
        }
        if (opcode === 0x1) {
          this.onMessage?.(payload.toString('utf8'));
        }
      }
    }
  }
}

export function handleLanInfoRequest(req, res, port) {
  res.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
  });
  res.end(
    JSON.stringify({
      ok: true,
      port,
      addresses: getLocalNetworkAddresses(),
    })
  );
}

export function attachLanRelay(httpServer, options = {}) {
  const allowRootUpgrade = Boolean(options.allowRootUpgrade);
  let resolvedPort =
    typeof options.port === 'number' && options.port > 0
      ? options.port
      : DEFAULT_LAN_PORT;

  let hostPeer = null;
  let guestPeer = null;
  let hostName = 'Host';
  let udpSocket = null;

  const stopUdpResponder = () => {
    if (udpSocket) {
      try {
        udpSocket.close();
      } catch {
        // Ignore
      }
      udpSocket = null;
    }
  };

  const startUdpResponder = () => {
    if (udpSocket) return;
    try {
      const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      sock.on('error', () => {
        // Best-effort: EADDRINUSE or restricted networks shouldn't fail hosting
        stopUdpResponder();
      });
      sock.on('message', (msg, rinfo) => {
        if (!hostPeer) return;
        const text = msg.toString('utf8').trim();
        if (!text.startsWith('DDCHESS_DISCOVER')) return;
        const reply = Buffer.from(
          JSON.stringify({
            app: 'ddchess',
            v: 1,
            hostName,
            port: getListenPort(),
          }),
          'utf8'
        );
        sock.send(reply, rinfo.port, rinfo.address, () => {});
      });
      sock.bind(LAN_DISCOVERY_PORT, '0.0.0.0', () => {
        try {
          sock.setBroadcast(true);
        } catch {
          // Ignore
        }
      });
      udpSocket = sock;
    } catch {
      // Ignore UDP errors
    }
  };

  const getListenPort = () => {
    const addr = httpServer.address();
    if (addr && typeof addr === 'object' && addr.port) {
      return addr.port;
    }
    return resolvedPort;
  };

  const shouldHandleUrl = (url = '') => {
    const path = String(url).split('?')[0];
    if (path === LAN_WS_PATH || path.startsWith(`${LAN_WS_PATH}/`)) {
      return true;
    }
    if (allowRootUpgrade && (path === '' || path === '/')) {
      return true;
    }
    return false;
  };

  const onUpgrade = (req, socket, head) => {
    if (!shouldHandleUrl(req.url)) {
      return;
    }

    let role = null; // 'host' | 'guest'
    let peer = null;

    const handlePeerMessage = (rawText) => {
      let parsed = null;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }

      if (!role) {
        if (parsed && parsed.type === 'relay_host') {
          if (hostPeer && hostPeer !== peer) {
            // Replace stale host connection cleanly
            const prevHost = hostPeer;
            hostPeer = null;
            prevHost.close(1000, 'Replaced by new host');
          }
          if (guestPeer) {
            const prevGuest = guestPeer;
            guestPeer = null;
            prevGuest.sendJson({
              type: 'relay_peer_disconnected',
              reason: 'host_reset',
            });
            prevGuest.close(1000, 'Host reset');
          }
          role = 'host';
          hostPeer = peer;
          hostName =
            typeof parsed.hostName === 'string' && parsed.hostName.trim()
              ? parsed.hostName.trim()
              : 'Host';
          startUdpResponder();
          peer.sendJson({
            type: 'relay_hosted',
            port: getListenPort(),
            addresses: getLocalNetworkAddresses(),
          });
          return;
        }

        // First message from a guest (e.g. 'hello')
        if (!hostPeer) {
          peer.sendJson({
            type: 'relay_error',
            code: 'no_host',
            message: 'Host has not created a room yet',
          });
          peer.close(4001, 'No host');
          return;
        }
        if (guestPeer && guestPeer !== peer) {
          peer.sendJson({
            type: 'relay_error',
            code: 'room_full',
            message: 'Room is already full',
          });
          peer.close(4002, 'Room full');
          return;
        }

        role = 'guest';
        guestPeer = peer;
        hostPeer.sendJson({ type: 'relay_peer_connected' });
        hostPeer.sendText(rawText);
        return;
      }

      if (role === 'host') {
        if (parsed && parsed.type === 'relay_host') {
          hostName =
            typeof parsed.hostName === 'string' && parsed.hostName.trim()
              ? parsed.hostName.trim()
              : hostName;
          peer.sendJson({
            type: 'relay_hosted',
            port: getListenPort(),
            addresses: getLocalNetworkAddresses(),
          });
          return;
        }
        if (guestPeer) {
          guestPeer.sendText(rawText);
        }
        return;
      }

      if (role === 'guest') {
        if (hostPeer) {
          hostPeer.sendText(rawText);
        }
      }
    };

    const handlePeerClose = () => {
      if (role === 'host' && hostPeer === peer) {
        hostPeer = null;
        stopUdpResponder();
        if (guestPeer) {
          const g = guestPeer;
          guestPeer = null;
          g.sendJson({
            type: 'relay_peer_disconnected',
            reason: 'host_left',
          });
          g.close(1000, 'Host closed room');
        }
      } else if (role === 'guest' && guestPeer === peer) {
        guestPeer = null;
        if (hostPeer) {
          hostPeer.sendJson({
            type: 'relay_peer_disconnected',
            reason: 'guest_left',
          });
        }
      }
    };

    peer = new WsPeer(socket, handlePeerMessage, handlePeerClose);
    if (!WsPeer.performHandshake(req, socket, head)) {
      return;
    }
  };

  httpServer.on('upgrade', onUpgrade);

  return {
    getStatus: () => ({
      hasHost: Boolean(hostPeer),
      hasGuest: Boolean(guestPeer),
      hostName,
      port: getListenPort(),
    }),
    close: () => {
      httpServer.off('upgrade', onUpgrade);
      stopUdpResponder();
      if (guestPeer) {
        const g = guestPeer;
        guestPeer = null;
        g.close(1001, 'Server shutting down');
      }
      if (hostPeer) {
        const h = hostPeer;
        hostPeer = null;
        h.close(1001, 'Server shutting down');
      }
    },
  };
}
