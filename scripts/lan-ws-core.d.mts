import type http from 'node:http';

export const DEFAULT_LAN_PORT: number;
export const LAN_WS_PATH: string;
export const LAN_DISCOVERY_PORT: number;

export interface LanNetworkAddressInfo {
  ip: string;
  iface: string;
  kind: 'vpn' | 'lan' | 'other';
  label: string;
}

export function classifyIpv4Address(
  ip: string,
  ifaceName?: string
): { kind: 'vpn' | 'lan' | 'other'; label: string };

export function getLocalNetworkAddresses(): LanNetworkAddressInfo[];

export function handleLanInfoRequest(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  port: number
): void;

export function attachLanRelay(
  httpServer: http.Server,
  options?: { allowRootUpgrade?: boolean; port?: number }
): {
  getStatus: () => {
    hasHost: boolean;
    hasGuest: boolean;
    hostName: string;
    port: number;
  };
  close: () => void;
};
