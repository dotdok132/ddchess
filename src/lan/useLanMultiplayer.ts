import { useCallback, useEffect, useRef, useState } from 'react';
import type { Square } from 'chess.js';
import { DEFAULT_POSITION } from '../game/chessHelpers';
import type { TimeControlId } from '../game/timeControl';
import type { PlayerColor, PromotionPiece, SideChoice } from '../game/types';
import {
  DEFAULT_LAN_PORT,
  LAN_PROTOCOL_VERSION,
  type DiscoveredLanRoom,
  type LanForcedOutcome,
  type LanMessage,
  type LanNetworkAddress,
} from './lanProtocol';
import {
  createLanTransport,
  isNativeLanAvailable,
  LanTransportError,
  type LanTransport,
  type LanTransportErrorCode,
} from './lanTransport';

const LAN_NAME_KEY = 'ddchess_lan_name_v1';
const LAN_RECENT_KEY = 'ddchess_lan_recent_v1';
const MAX_RECENT_HOSTS = 5;

function loadLanName(): string {
  if (typeof localStorage === 'undefined') return 'Player';
  try {
    const val = localStorage.getItem(LAN_NAME_KEY);
    return val && val.trim() ? val.trim() : 'Player';
  } catch {
    return 'Player';
  }
}

function saveLanName(name: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LAN_NAME_KEY, name);
  } catch {
    // Ignore
  }
}

function loadRecentHosts(): string[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LAN_RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

function saveRecentHosts(hosts: string[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LAN_RECENT_KEY, JSON.stringify(hosts));
  } catch {
    // Ignore
  }
}

function resolveSideChoice(choice: SideChoice): PlayerColor {
  if (choice === 'random') {
    return Math.random() < 0.5 ? 'w' : 'b';
  }
  return choice;
}

export type LanRole = 'none' | 'host' | 'guest';
export type LanStatus =
  | 'idle'
  | 'hosting_waiting'
  | 'connecting'
  | 'connected'
  | 'error';

export interface LanSyncSnapshot {
  initialFen: string;
  movesUci: string[];
  clocksMs: { w: number; b: number };
  forcedOutcome: LanForcedOutcome | null;
  playerColor: PlayerColor;
  timeControlId: TimeControlId;
}

export interface UseLanMultiplayerOptions {
  onGameStart: (params: {
    playerColor: PlayerColor;
    timeControlId: TimeControlId;
    opponentName: string;
    initialFen: string;
  }) => void;
  onRemoteMove: (move: {
    from: Square;
    to: Square;
    promotion?: PromotionPiece;
    clocksMs?: { w: number; b: number };
  }) => void;
  onStateSync: (sync: {
    movesUci: string[];
    clocksMs: { w: number; b: number };
    forcedOutcome: LanForcedOutcome | null;
    initialFen: string;
    playerColor: PlayerColor;
    timeControlId: TimeControlId;
    opponentName: string;
  }) => void;
  onRemoteOutcome: (outcome: LanForcedOutcome) => void;
  getSyncSnapshot: () => LanSyncSnapshot;
}

export function useLanMultiplayer(options: UseLanMultiplayerOptions) {
  const isNative = isNativeLanAvailable();

  const [role, setRole] = useState<LanRole>('none');
  const [status, setStatus] = useState<LanStatus>('idle');
  const [errorCode, setErrorCode] = useState<LanTransportErrorCode | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hostPort, setHostPort] = useState<number>(DEFAULT_LAN_PORT);
  const [addresses, setAddresses] = useState<LanNetworkAddress[]>([]);
  const [discoveredRooms, setDiscoveredRooms] = useState<DiscoveredLanRoom[]>([]);
  const [discovering, setDiscovering] = useState<boolean>(false);
  const [recentHosts, setRecentHosts] = useState<string[]>(() => loadRecentHosts());
  const [playerName, setPlayerNameState] = useState<string>(() => loadLanName());
  const [opponentName, setOpponentName] = useState<string>('Opponent');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [peerDisconnected, setPeerDisconnected] = useState<boolean>(false);
  const [incomingDrawOffer, setIncomingDrawOffer] = useState<boolean>(false);
  const [outgoingDrawOffer, setOutgoingDrawOffer] = useState<boolean>(false);
  const [incomingRematchOffer, setIncomingRematchOffer] = useState<boolean>(false);
  const [outgoingRematchOffer, setOutgoingRematchOffer] = useState<boolean>(false);
  const [activeGameId, setActiveGameId] = useState<string | null>(null);

  const optionsRef = useRef(options);
  optionsRef.current = options;

  const roleRef = useRef(role);
  roleRef.current = role;

  const statusRef = useRef(status);
  statusRef.current = status;

  const playerNameRef = useRef(playerName);
  playerNameRef.current = playerName;

  const opponentNameRef = useRef(opponentName);
  opponentNameRef.current = opponentName;

  const activeGameIdRef = useRef(activeGameId);
  activeGameIdRef.current = activeGameId;

  const hostConfigRef = useRef<{
    sideChoice: SideChoice;
    timeControlId: TimeControlId;
    currentHostColor: PlayerColor;
  }>({
    sideChoice: 'w',
    timeControlId: 'unlimited',
    currentHostColor: 'w',
  });

  const transportRef = useRef<LanTransport | null>(null);

  const sendSafe = useCallback((msg: LanMessage) => {
    void transportRef.current?.send(msg).catch(() => {
      // Transport errors surface via onError / onPeerDisconnected
    });
  }, []);

  const clearOffers = useCallback(() => {
    setIncomingDrawOffer(false);
    setOutgoingDrawOffer(false);
    setIncomingRematchOffer(false);
    setOutgoingRematchOffer(false);
  }, []);

  const startHostedMatch = useCallback(
    (guestName: string, hostColor: PlayerColor, tcId: TimeControlId) => {
      const gameId = `lan-${Date.now()}`;
      hostConfigRef.current.currentHostColor = hostColor;
      hostConfigRef.current.timeControlId = tcId;
      activeGameIdRef.current = gameId;
      setActiveGameId(gameId);
      setOpponentName(guestName);
      opponentNameRef.current = guestName;
      setStatus('connected');
      statusRef.current = 'connected';
      setPeerDisconnected(false);
      setErrorCode(null);
      setErrorMessage(null);
      clearOffers();

      sendSafe({
        type: 'welcome',
        protocolVersion: LAN_PROTOCOL_VERSION,
        hostName: playerNameRef.current,
        hostColor,
        timeControlId: tcId,
        initialFen: DEFAULT_POSITION,
        gameId,
      });

      optionsRef.current.onGameStart({
        playerColor: hostColor,
        timeControlId: tcId,
        opponentName: guestName,
        initialFen: DEFAULT_POSITION,
      });
    },
    [clearOffers, sendSafe]
  );

  // Initialize transport once
  useEffect(() => {
    const transport = createLanTransport({
      onPeerConnected: () => {
        setPeerDisconnected(false);
      },

      onPeerDisconnected: () => {
        if (roleRef.current === 'host') {
          if (statusRef.current === 'connected') {
            setPeerDisconnected(true);
            setStatus('hosting_waiting');
            clearOffers();
          }
        } else if (roleRef.current === 'guest') {
          if (statusRef.current === 'connected') {
            setPeerDisconnected(true);
            setStatus('error');
            setErrorCode('connection_failed');
            clearOffers();
          }
        }
      },

      onError: (code, message) => {
        setErrorCode(code);
        setErrorMessage(message);
        if (statusRef.current !== 'connected') {
          setStatus('error');
        }
      },

      onMessage: (msg) => {
        switch (msg.type) {
          case 'hello': {
            if (roleRef.current !== 'host') break;
            const guestName = msg.name?.trim() || 'Guest';
            const hostColor = resolveSideChoice(hostConfigRef.current.sideChoice);
            startHostedMatch(
              guestName,
              hostColor,
              hostConfigRef.current.timeControlId
            );
            break;
          }

          case 'welcome': {
            if (roleRef.current !== 'guest') break;
            const guestColor: PlayerColor = msg.hostColor === 'w' ? 'b' : 'w';
            const opp = msg.hostName?.trim() || 'Host';
            activeGameIdRef.current = msg.gameId;
            setActiveGameId(msg.gameId);
            setOpponentName(opp);
            opponentNameRef.current = opp;
            setStatus('connected');
            statusRef.current = 'connected';
            setPeerDisconnected(false);
            setErrorCode(null);
            setErrorMessage(null);
            clearOffers();

            optionsRef.current.onGameStart({
              playerColor: guestColor,
              timeControlId: msg.timeControlId,
              opponentName: opp,
              initialFen: msg.initialFen || DEFAULT_POSITION,
            });
            break;
          }

          case 'move': {
            if (
              activeGameIdRef.current &&
              msg.gameId !== activeGameIdRef.current
            ) {
              break;
            }
            setIncomingDrawOffer(false);
            setOutgoingDrawOffer(false);
            optionsRef.current.onRemoteMove({
              from: msg.from,
              to: msg.to,
              promotion: msg.promotion,
              clocksMs: msg.clocksMs,
            });
            break;
          }

          case 'resign': {
            const snap = optionsRef.current.getSyncSnapshot();
            optionsRef.current.onRemoteOutcome({
              status: 'resigned',
              winner: snap.playerColor,
            });
            break;
          }

          case 'timeout': {
            optionsRef.current.onRemoteOutcome({
              status: 'timeout',
              winner: msg.loser === 'w' ? 'b' : 'w',
            });
            break;
          }

          case 'draw_offer': {
            setIncomingDrawOffer(true);
            break;
          }

          case 'draw_response': {
            setOutgoingDrawOffer(false);
            if (msg.accept) {
              optionsRef.current.onRemoteOutcome({
                status: 'draw_agreed',
                winner: null,
              });
            }
            break;
          }

          case 'rematch_offer': {
            setIncomingRematchOffer(true);
            break;
          }

          case 'rematch_response': {
            setOutgoingRematchOffer(false);
            if (msg.accept && roleRef.current === 'host') {
              const nextColor: PlayerColor =
                hostConfigRef.current.currentHostColor === 'w' ? 'b' : 'w';
              startHostedMatch(
                opponentNameRef.current,
                nextColor,
                hostConfigRef.current.timeControlId
              );
            }
            break;
          }

          case 'sync_request': {
            const snap = optionsRef.current.getSyncSnapshot();
            if (!activeGameIdRef.current) break;
            const hostColor =
              roleRef.current === 'host'
                ? snap.playerColor
                : snap.playerColor === 'w'
                  ? 'b'
                  : 'w';
            sendSafe({
              type: 'state_sync',
              gameId: activeGameIdRef.current,
              hostName:
                roleRef.current === 'host'
                  ? playerNameRef.current
                  : opponentNameRef.current,
              guestName:
                roleRef.current === 'guest'
                  ? playerNameRef.current
                  : opponentNameRef.current,
              hostColor,
              timeControlId: snap.timeControlId,
              initialFen: snap.initialFen,
              movesUci: snap.movesUci,
              clocksMs: snap.clocksMs,
              forcedOutcome: snap.forcedOutcome,
            });
            break;
          }

          case 'state_sync': {
            activeGameIdRef.current = msg.gameId;
            setActiveGameId(msg.gameId);
            const myColor: PlayerColor =
              roleRef.current === 'host'
                ? msg.hostColor
                : msg.hostColor === 'w'
                  ? 'b'
                  : 'w';
            const opp =
              roleRef.current === 'host' ? msg.guestName : msg.hostName;
            setOpponentName(opp);
            opponentNameRef.current = opp;
            optionsRef.current.onStateSync({
              movesUci: msg.movesUci,
              clocksMs: msg.clocksMs,
              forcedOutcome: msg.forcedOutcome,
              initialFen: msg.initialFen,
              playerColor: myColor,
              timeControlId: msg.timeControlId,
              opponentName: opp,
            });
            break;
          }

          case 'ping': {
            sendSafe({ type: 'pong', ts: msg.ts });
            break;
          }

          case 'pong': {
            const rtt = Date.now() - msg.ts;
            if (rtt >= 0 && rtt < 30_000) {
              setLatencyMs(rtt);
            }
            break;
          }

          case 'leave': {
            setPeerDisconnected(true);
            clearOffers();
            break;
          }
        }
      },
    });

    transportRef.current = transport;
    void transport
      .getNetworkInfo()
      .then((info) => {
        setHostPort(info.port);
        setAddresses(info.addresses);
      })
      .catch(() => {
        // Non-fatal on static web origins without local relay
      });

    return () => {
      void transport.destroy();
      if (transportRef.current === transport) {
        transportRef.current = null;
      }
    };
  }, [clearOffers, sendSafe, startHostedMatch]);

  // Keepalive ping every 10s while connected
  useEffect(() => {
    if (status !== 'connected') {
      setLatencyMs(null);
      return;
    }
    sendSafe({ type: 'ping', ts: Date.now() });
    const timer = setInterval(() => {
      sendSafe({ type: 'ping', ts: Date.now() });
    }, 10_000);
    return () => clearInterval(timer);
  }, [status, sendSafe]);

  const setPlayerName = useCallback((name: string) => {
    const clean = name.slice(0, 24);
    setPlayerNameState(clean);
    saveLanName(clean.trim() || 'Player');
  }, []);

  const refreshNetworkInfo = useCallback(async () => {
    if (!transportRef.current) return;
    try {
      const info = await transportRef.current.getNetworkInfo();
      setHostPort(info.port);
      setAddresses(info.addresses);
    } catch {
      // Ignore
    }
  }, []);

  const refreshRooms = useCallback(async () => {
    if (!transportRef.current || !isNative) return;
    setDiscovering(true);
    try {
      const rooms = await transportRef.current.discoverRooms();
      setDiscoveredRooms(rooms);
    } catch {
      setDiscoveredRooms([]);
    } finally {
      setDiscovering(false);
    }
  }, [isNative]);

  const startHosting = useCallback(
    async (params: {
      port?: number;
      sideChoice: SideChoice;
      timeControlId: TimeControlId;
    }): Promise<boolean> => {
      if (!transportRef.current) return false;
      const cleanName = playerNameRef.current.trim() || 'Player';
      hostConfigRef.current = {
        sideChoice: params.sideChoice,
        timeControlId: params.timeControlId,
        currentHostColor: 'w',
      };
      setErrorCode(null);
      setErrorMessage(null);
      setPeerDisconnected(false);
      clearOffers();

      try {
        const res = await transportRef.current.startHost({
          port: params.port ?? DEFAULT_LAN_PORT,
          hostName: cleanName,
        });
        setRole('host');
        roleRef.current = 'host';
        setStatus('hosting_waiting');
        statusRef.current = 'hosting_waiting';
        setHostPort(res.port);
        setAddresses(res.addresses);
        return true;
      } catch (err) {
        setRole('none');
        roleRef.current = 'none';
        setStatus('error');
        statusRef.current = 'error';
        if (err instanceof LanTransportError) {
          setErrorCode(err.code);
          setErrorMessage(err.message);
        } else {
          setErrorCode('connection_failed');
          setErrorMessage(
            err instanceof Error ? err.message : 'Failed to start host'
          );
        }
        return false;
      }
    },
    [clearOffers]
  );

  const stopHosting = useCallback(async () => {
    clearOffers();
    setPeerDisconnected(false);
    setActiveGameId(null);
    activeGameIdRef.current = null;
    setRole('none');
    roleRef.current = 'none';
    setStatus('idle');
    statusRef.current = 'idle';
    await transportRef.current?.stopHost();
  }, [clearOffers]);

  const connectToHost = useCallback(
    async (rawAddress: string): Promise<boolean> => {
      if (!transportRef.current) return false;
      setErrorCode(null);
      setErrorMessage(null);
      setPeerDisconnected(false);
      clearOffers();
      setRole('guest');
      roleRef.current = 'guest';
      setStatus('connecting');
      statusRef.current = 'connecting';

      try {
        const { display } = await transportRef.current.connect(rawAddress);
        setRecentHosts((prev) => {
          const next = [
            display,
            ...prev.filter((item) => item !== display),
          ].slice(0, MAX_RECENT_HOSTS);
          saveRecentHosts(next);
          return next;
        });

        await transportRef.current.send({
          type: 'hello',
          protocolVersion: LAN_PROTOCOL_VERSION,
          name: playerNameRef.current.trim() || 'Player',
        });
        return true;
      } catch (err) {
        setRole('none');
        roleRef.current = 'none';
        setStatus('error');
        statusRef.current = 'error';
        if (err instanceof LanTransportError) {
          setErrorCode(err.code);
          setErrorMessage(err.message);
        } else {
          setErrorCode('connection_failed');
          setErrorMessage(
            err instanceof Error ? err.message : 'Failed to connect'
          );
        }
        return false;
      }
    },
    [clearOffers]
  );

  const disconnect = useCallback(async () => {
    if (statusRef.current === 'connected') {
      sendSafe({ type: 'leave', reason: 'user_left' });
    }
    clearOffers();
    setPeerDisconnected(false);
    setActiveGameId(null);
    activeGameIdRef.current = null;
    const prevRole = roleRef.current;
    setRole('none');
    roleRef.current = 'none';
    setStatus('idle');
    statusRef.current = 'idle';
    if (prevRole === 'host') {
      await transportRef.current?.stopHost();
    } else {
      await transportRef.current?.disconnect();
    }
  }, [clearOffers, sendSafe]);

  const sendMove = useCallback(
    (params: {
      from: Square;
      to: Square;
      promotion?: PromotionPiece;
      ply: number;
      clocksMs?: { w: number; b: number };
    }) => {
      if (!activeGameIdRef.current) return;
      setIncomingDrawOffer(false);
      setOutgoingDrawOffer(false);
      sendSafe({
        type: 'move',
        gameId: activeGameIdRef.current,
        ply: params.ply,
        from: params.from,
        to: params.to,
        promotion: params.promotion,
        clocksMs: params.clocksMs,
      });
    },
    [sendSafe]
  );

  const sendResign = useCallback(() => {
    if (!activeGameIdRef.current) return;
    sendSafe({ type: 'resign', gameId: activeGameIdRef.current });
  }, [sendSafe]);

  const sendTimeout = useCallback(
    (loser: PlayerColor) => {
      if (!activeGameIdRef.current) return;
      sendSafe({ type: 'timeout', gameId: activeGameIdRef.current, loser });
    },
    [sendSafe]
  );

  const offerDraw = useCallback(() => {
    if (!activeGameIdRef.current || statusRef.current !== 'connected') return;
    setOutgoingDrawOffer(true);
    sendSafe({ type: 'draw_offer', gameId: activeGameIdRef.current });
  }, [sendSafe]);

  const respondDraw = useCallback(
    (accept: boolean) => {
      if (!activeGameIdRef.current) return;
      setIncomingDrawOffer(false);
      sendSafe({
        type: 'draw_response',
        gameId: activeGameIdRef.current,
        accept,
      });
      if (accept) {
        optionsRef.current.onRemoteOutcome({
          status: 'draw_agreed',
          winner: null,
        });
      }
    },
    [sendSafe]
  );

  const offerRematch = useCallback(() => {
    if (!activeGameIdRef.current || statusRef.current !== 'connected') return;
    setOutgoingRematchOffer(true);
    sendSafe({ type: 'rematch_offer', gameId: activeGameIdRef.current });
  }, [sendSafe]);

  const respondRematch = useCallback(
    (accept: boolean) => {
      if (!activeGameIdRef.current) return;
      setIncomingRematchOffer(false);
      sendSafe({
        type: 'rematch_response',
        gameId: activeGameIdRef.current,
        accept,
      });
      if (accept && roleRef.current === 'host') {
        const nextColor: PlayerColor =
          hostConfigRef.current.currentHostColor === 'w' ? 'b' : 'w';
        startHostedMatch(
          opponentNameRef.current,
          nextColor,
          hostConfigRef.current.timeControlId
        );
      }
    },
    [sendSafe, startHostedMatch]
  );

  const requestSync = useCallback(() => {
    if (!activeGameIdRef.current) return;
    sendSafe({ type: 'sync_request', gameId: activeGameIdRef.current });
  }, [sendSafe]);

  return {
    isNative,
    role,
    status,
    errorCode,
    errorMessage,
    hostPort,
    addresses,
    discoveredRooms,
    discovering,
    recentHosts,
    playerName,
    opponentName,
    latencyMs,
    peerDisconnected,
    incomingDrawOffer,
    outgoingDrawOffer,
    incomingRematchOffer,
    outgoingRematchOffer,
    activeGameId,
    setPlayerName,
    refreshNetworkInfo,
    refreshRooms,
    startHosting,
    stopHosting,
    connectToHost,
    disconnect,
    sendMove,
    sendResign,
    sendTimeout,
    offerDraw,
    respondDraw,
    offerRematch,
    respondRematch,
    requestSync,
  };
}
