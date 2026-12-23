import type { Square } from 'chess.js';
import type { TimeControlId } from '../game/timeControl';
import type { PlayerColor, PromotionPiece } from '../game/types';

export const LAN_PROTOCOL_VERSION = 1;
export const DEFAULT_LAN_PORT = 8765;
export const LAN_WS_PATH = '/ddchess-lan';
export const LAN_DISCOVERY_PORT = 41234;

export interface LanNetworkAddress {
  ip: string;
  iface: string;
  kind: 'vpn' | 'lan' | 'other';
  label: string;
}

export interface DiscoveredLanRoom {
  ip: string;
  port: number;
  hostName: string;
}

export interface LanForcedOutcome {
  status: 'resigned' | 'timeout' | 'draw_agreed';
  winner: PlayerColor | null;
}

export type LanRelayErrorCode = 'no_host' | 'room_full' | 'invalid';

export type LanMessage =
  | { type: 'hello'; protocolVersion: number; name: string }
  | {
      type: 'welcome';
      protocolVersion: number;
      hostName: string;
      hostColor: PlayerColor;
      timeControlId: TimeControlId;
      initialFen: string;
      gameId: string;
    }
  | {
      type: 'state_sync';
      gameId: string;
      hostName: string;
      guestName: string;
      hostColor: PlayerColor;
      timeControlId: TimeControlId;
      initialFen: string;
      movesUci: string[];
      clocksMs: { w: number; b: number };
      forcedOutcome: LanForcedOutcome | null;
    }
  | { type: 'sync_request'; gameId: string }
  | {
      type: 'move';
      gameId: string;
      ply: number;
      from: Square;
      to: Square;
      promotion?: PromotionPiece;
      clocksMs?: { w: number; b: number };
    }
  | { type: 'resign'; gameId: string }
  | { type: 'timeout'; gameId: string; loser: PlayerColor }
  | { type: 'draw_offer'; gameId: string }
  | { type: 'draw_response'; gameId: string; accept: boolean }
  | { type: 'rematch_offer'; gameId: string }
  | { type: 'rematch_response'; gameId: string; accept: boolean }
  | { type: 'ping'; ts: number }
  | { type: 'pong'; ts: number }
  | { type: 'leave'; reason?: string }
  | { type: 'relay_host'; hostName: string }
  | { type: 'relay_hosted'; port: number; addresses: LanNetworkAddress[] }
  | { type: 'relay_peer_connected' }
  | { type: 'relay_peer_disconnected'; reason?: string }
  | { type: 'relay_error'; code: LanRelayErrorCode; message: string };

export interface ParsedLanAddress {
  host: string;
  port: number;
  protocol: 'ws' | 'wss';
  wsUrl: string;
  display: string;
}

const VALID_MESSAGE_TYPES = new Set<LanMessage['type']>([
  'hello',
  'welcome',
  'state_sync',
  'sync_request',
  'move',
  'resign',
  'timeout',
  'draw_offer',
  'draw_response',
  'rematch_offer',
  'rematch_response',
  'ping',
  'pong',
  'leave',
  'relay_host',
  'relay_hosted',
  'relay_peer_connected',
  'relay_peer_disconnected',
  'relay_error',
]);

/**
 * Classify an IPv4 address + interface name into VPN (Radmin/Tailscale/etc.), LAN, or other.
 */
export function classifyIpv4Address(
  ip: string,
  ifaceName: string = ''
): { kind: 'vpn' | 'lan' | 'other'; label: string } {
  const cleanIp = ip.trim();
  const iface = ifaceName.trim();
  const octets = cleanIp.split('.').map((part) => Number(part));
  const first = octets[0] ?? -1;
  const second = octets[1] ?? -1;

  if (first === 26 || /radmin/i.test(iface)) {
    return { kind: 'vpn', label: 'Radmin VPN' };
  }
  if (
    (first === 100 && second >= 64 && second <= 127) ||
    /tailscale/i.test(iface)
  ) {
    return { kind: 'vpn', label: 'Tailscale VPN' };
  }
  if (/(tun|tap|wg|zt|zerotier|vpn|hamachi)/i.test(iface)) {
    return { kind: 'vpn', label: 'VPN' };
  }
  if (
    first === 192 && second === 168 ||
    first === 10 ||
    (first === 172 && second >= 16 && second <= 31)
  ) {
    return { kind: 'lan', label: 'LAN' };
  }
  return { kind: 'other', label: iface || 'IP' };
}

function isValidPort(port: number): boolean {
  return Number.isInteger(port) && port >= 1 && port <= 65535;
}

function formatHostForUrl(host: string): string {
  return host.includes(':') && !host.startsWith('[') ? `[${host}]` : host;
}

/**
 * Parse a user-provided LAN/VPN host string, URL, or invite link with ?join=.
 */
export function parseLanAddress(
  raw: string,
  defaultPort: number = DEFAULT_LAN_PORT
): ParsedLanAddress | null {
  let input = raw.trim();
  if (!input) return null;

  // Support pasting an invite link containing ?join=...
  const joinMatch = input.match(/[?&]join=([^&#]+)/i);
  if (joinMatch && joinMatch[1]) {
    try {
      const decoded = decodeURIComponent(joinMatch[1]).trim();
      if (decoded && decoded !== input) {
        return parseLanAddress(decoded, defaultPort);
      }
    } catch {
      // Fall back to parsing input directly
    }
  }

  let protocol: 'ws' | 'wss' = 'ws';
  if (/^wss:\/\//i.test(input) || /^https:\/\//i.test(input)) {
    protocol = 'wss';
  }

  // Strip scheme if present
  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(input);
  if (hasScheme) {
    if (!/^(ws|wss|http|https):\/\//i.test(input)) {
      return null;
    }
    input = input.replace(/^(ws|wss|http|https):\/\//i, '');
  }

  // Strip path, query, fragment
  const slashIdx = input.search(/[/?#]/);
  const authority = slashIdx >= 0 ? input.slice(0, slashIdx) : input;
  if (!authority) return null;

  let host = '';
  let port = defaultPort;

  if (authority.startsWith('[')) {
    const closeIdx = authority.indexOf(']');
    if (closeIdx <= 1) return null;
    host = authority.slice(1, closeIdx).trim();
    const rest = authority.slice(closeIdx + 1).trim();
    if (rest) {
      if (!rest.startsWith(':')) return null;
      const parsedPort = Number(rest.slice(1));
      if (!isValidPort(parsedPort)) return null;
      port = parsedPort;
    }
  } else {
    const firstColon = authority.indexOf(':');
    const lastColon = authority.lastIndexOf(':');
    if (firstColon !== -1 && firstColon === lastColon) {
      host = authority.slice(0, firstColon).trim();
      const portStr = authority.slice(firstColon + 1).trim();
      if (!portStr) return null;
      const parsedPort = Number(portStr);
      if (!isValidPort(parsedPort)) return null;
      port = parsedPort;
    } else if (firstColon !== -1) {
      // Bare IPv6 literal without brackets
      host = authority.trim();
    } else {
      host = authority.trim();
    }
  }

  if (!host || /\s/.test(host)) return null;
  // Reject invalid host characters (only hostname/IPv4/IPv6 chars allowed)
  if (!/^[a-zA-Z0-9._:-]+$/.test(host)) return null;

  const formattedHost = formatHostForUrl(host);
  const display = `${formattedHost}:${port}`;
  const wsUrl = `${protocol}://${display}${LAN_WS_PATH}`;

  return {
    host,
    port,
    protocol,
    wsUrl,
    display,
  };
}

export function parseLanMessage(raw: string): LanMessage | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw) as Partial<LanMessage> | null;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.type !== 'string') {
      return null;
    }
    if (!VALID_MESSAGE_TYPES.has(parsed.type as LanMessage['type'])) {
      return null;
    }
    return parsed as LanMessage;
  } catch {
    return null;
  }
}
