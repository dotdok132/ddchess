import { useEffect, useRef, useState, type FormEvent } from 'react';
import { TIME_CONTROLS, type TimeControlId } from '../game/timeControl';
import type { SideChoice } from '../game/types';
import { useI18n } from '../i18n/I18nContext';
import type { TranslationKey } from '../i18n/translations';
import {
  DEFAULT_LAN_PORT,
  type DiscoveredLanRoom,
  type LanNetworkAddress,
} from '../lan/lanProtocol';
import type { LanTransportErrorCode } from '../lan/lanTransport';
import type { LanRole, LanStatus } from '../lan/useLanMultiplayer';

interface LanLobbyDialogProps {
  open: boolean;
  initialTab?: 'host' | 'join';
  initialJoinAddress?: string;
  isNative: boolean;
  role: LanRole;
  status: LanStatus;
  errorCode: LanTransportErrorCode | null;
  errorMessage: string | null;
  hostPort: number;
  addresses: LanNetworkAddress[];
  discoveredRooms: DiscoveredLanRoom[];
  discovering: boolean;
  recentHosts: string[];
  playerName: string;
  opponentName: string;
  sideChoice: SideChoice;
  timeControlId: TimeControlId;
  onChangePlayerName: (name: string) => void;
  onChangeSideChoice: (side: SideChoice) => void;
  onChangeTimeControl: (tc: TimeControlId) => void;
  onStartHosting: (port: number) => Promise<boolean>;
  onStopHosting: () => Promise<void>;
  onConnect: (address: string) => Promise<boolean>;
  onDisconnect: () => Promise<void>;
  onRefreshRooms: () => Promise<void>;
  onOpenBoard: () => void;
  onClose: () => void;
}

const SIDE_OPTIONS: Array<{ value: SideChoice; labelKey: TranslationKey }> = [
  { value: 'w', labelKey: 'common.white' },
  { value: 'random', labelKey: 'common.random' },
  { value: 'b', labelKey: 'common.black' },
];

function getErrorKey(code: LanTransportErrorCode | null): TranslationKey | null {
  switch (code) {
    case 'timeout':
      return 'lan.errTimeout';
    case 'connection_failed':
      return 'lan.errConnectionFailed';
    case 'mixed_content':
      return 'lan.errMixedContent';
    case 'no_local_server':
      return 'lan.errNoLocalServer';
    case 'invalid_address':
      return 'lan.errInvalidAddress';
    case 'no_host':
      return 'lan.errNoHost';
    case 'room_full':
      return 'lan.errRoomFull';
    default:
      return null;
  }
}

async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export function LanLobbyDialog({
  open,
  initialTab = 'host',
  initialJoinAddress = '',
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
  sideChoice,
  timeControlId,
  onChangePlayerName,
  onChangeSideChoice,
  onChangeTimeControl,
  onStartHosting,
  onStopHosting,
  onConnect,
  onDisconnect,
  onRefreshRooms,
  onOpenBoard,
  onClose,
}: LanLobbyDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const { t } = useI18n();

  const [tab, setTab] = useState<'host' | 'join'>(initialTab);
  const [portInput, setPortInput] = useState<string>(
    String(hostPort || DEFAULT_LAN_PORT)
  );
  const [addressInput, setAddressInput] = useState<string>(initialJoinAddress);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setTab(initialTab);
      if (initialJoinAddress) {
        setAddressInput(initialJoinAddress);
      }
      dialog.showModal();
      if (isNative && initialTab === 'join') {
        void onRefreshRooms();
      }
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initialTab, initialJoinAddress, isNative, onRefreshRooms]);

  useEffect(() => {
    if (hostPort) {
      setPortInput(String(hostPort));
    }
  }, [hostPort]);

  const handleCopy = async (id: string, text: string) => {
    const ok = await copyText(text);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    }
  };

  const handleHostSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsedPort = Number(portInput);
    const validPort =
      Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535
        ? parsedPort
        : DEFAULT_LAN_PORT;
    await onStartHosting(validPort);
  };

  const handleJoinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!addressInput.trim()) return;
    await onConnect(addressInput.trim());
  };

  const errorKey = getErrorKey(errorCode);
  const displayError = errorKey ? t(errorKey) : errorMessage;
  const isHosting = role === 'host' && status === 'hosting_waiting';
  const isConnected = status === 'connected';
  const isConnecting = status === 'connecting';

  return (
    <dialog
      ref={dialogRef}
      className="lan-dialog"
      aria-labelledby="lan-dialog-title"
      closedby="any"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={onClose}
    >
      <header className="theme-dialog-header">
        <h1 id="lan-dialog-title" className="dialog-title">
          {t('lan.title')}
        </h1>
        <button
          type="button"
          className="btn btn-secondary btn-xs"
          onClick={onClose}
        >
          {t('common.close')}
        </button>
      </header>

      <div className="lan-name-field">
        <label htmlFor="lan-player-name" className="lan-field-label">
          {t('lan.playerName')}
        </label>
        <input
          id="lan-player-name"
          type="text"
          className="lan-input"
          value={playerName}
          maxLength={24}
          placeholder={t('lan.playerNamePlaceholder')}
          onChange={(e) => onChangePlayerName(e.target.value)}
        />
      </div>

      {isConnected ? (
        <div className="lan-connected-card">
          <div className="lan-status-row">
            <span className="lan-dot is-online" aria-hidden="true" />
            <strong>{t('lan.connectedTitle')}</strong>
          </div>
          <p className="lan-muted-text">
            {t('lan.connectedDesc', { name: opponentName })}
          </p>
          <div className="lan-connected-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                onOpenBoard();
                onClose();
              }}
            >
              {t('lan.openBoard')}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm btn-danger-ghost"
              onClick={() => void onDisconnect()}
            >
              {t('common.disconnect')}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="lan-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'host'}
              className={`lan-tab-btn ${tab === 'host' ? 'is-active' : ''}`}
              onClick={() => setTab('host')}
            >
              {t('lan.tabHost')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'join'}
              className={`lan-tab-btn ${tab === 'join' ? 'is-active' : ''}`}
              onClick={() => {
                setTab('join');
                if (isNative) {
                  void onRefreshRooms();
                }
              }}
            >
              {t('lan.tabJoin')}
            </button>
          </div>

          {tab === 'host' ? (
            <form className="lan-tab-body" onSubmit={handleHostSubmit}>
              <div className="lan-config-block">
                <div
                  className="segmented-control"
                  role="group"
                  aria-label={t('home.sideAria')}
                >
                  {SIDE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isHosting}
                      className={`segment-btn ${
                        sideChoice === opt.value ? 'is-selected' : ''
                      }`}
                      onClick={() => onChangeSideChoice(opt.value)}
                    >
                      {t(opt.labelKey)}
                    </button>
                  ))}
                </div>

                <div
                  className="time-control-row"
                  role="group"
                  aria-label={t('time.label')}
                >
                  {TIME_CONTROLS.map((tc) => (
                    <button
                      key={tc.id}
                      type="button"
                      disabled={isHosting}
                      className={`time-pill ${
                        timeControlId === tc.id ? 'is-selected' : ''
                      }`}
                      onClick={() => onChangeTimeControl(tc.id)}
                      title={
                        tc.id === 'unlimited' ? t('time.unlimited') : tc.label
                      }
                    >
                      {tc.label}
                    </button>
                  ))}
                </div>

                {isNative && (
                  <div className="lan-port-row">
                    <label htmlFor="lan-port-input" className="lan-field-label">
                      {t('lan.portLabel')}
                    </label>
                    <input
                      id="lan-port-input"
                      type="number"
                      min={1024}
                      max={65535}
                      disabled={isHosting}
                      className="lan-input lan-port-input"
                      value={portInput}
                      onChange={(e) => setPortInput(e.target.value)}
                    />
                  </div>
                )}
              </div>

              {!isHosting ? (
                <button type="submit" className="btn btn-primary btn-full">
                  {t('lan.createRoom')}
                </button>
              ) : (
                <div className="lan-hosting-box">
                  <div className="lan-status-row">
                    <span className="lan-dot is-waiting" aria-hidden="true" />
                    <span className="lan-waiting-text">
                      {t('lan.waitingPeer')}
                    </span>
                  </div>

                  <div className="lan-addresses-section">
                    <span className="lan-field-label">
                      {t('lan.yourAddresses')}
                    </span>
                    {addresses.length === 0 ? (
                      <p className="lan-muted-text">{t('lan.noAddresses')}</p>
                    ) : (
                      <div className="lan-address-list">
                        {addresses.map((addr) => {
                          const ipPort = `${addr.ip}:${hostPort}`;
                          const shareUrl = !isNative
                            ? `http://${ipPort}/?join=${encodeURIComponent(ipPort)}`
                            : null;
                          return (
                            <div key={addr.ip} className="lan-address-row">
                              <div className="lan-address-meta">
                                <span
                                  className={`lan-badge is-${addr.kind}`}
                                >
                                  {addr.label}
                                </span>
                                <code className="lan-address-code">
                                  {ipPort}
                                </code>
                              </div>
                              <div className="lan-address-actions">
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-xs"
                                  onClick={() =>
                                    void handleCopy(`ip-${addr.ip}`, ipPort)
                                  }
                                >
                                  {copiedId === `ip-${addr.ip}`
                                    ? t('common.copied')
                                    : t('lan.copyAddress')}
                                </button>
                                {shareUrl && (
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-xs"
                                    onClick={() =>
                                      void handleCopy(`link-${addr.ip}`, shareUrl)
                                    }
                                  >
                                    {copiedId === `link-${addr.ip}`
                                      ? t('common.copied')
                                      : t('lan.copyLink')}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    <p className="lan-hint-text">{t('lan.radminHint')}</p>
                  </div>

                  <button
                    type="button"
                    className="btn btn-secondary btn-full btn-danger-ghost"
                    onClick={() => void onStopHosting()}
                  >
                    {t('lan.stopRoom')}
                  </button>
                </div>
              )}
            </form>
          ) : (
            <form className="lan-tab-body" onSubmit={handleJoinSubmit}>
              <div className="lan-join-field">
                <label htmlFor="lan-address-input" className="lan-field-label">
                  {t('lan.addressLabel')}
                </label>
                <div className="lan-join-input-row">
                  <input
                    id="lan-address-input"
                    type="text"
                    className="lan-input"
                    value={addressInput}
                    placeholder={t('lan.addressPlaceholder')}
                    onChange={(e) => setAddressInput(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={isConnecting || !addressInput.trim()}
                  >
                    {isConnecting ? t('lan.connecting') : t('lan.connectBtn')}
                  </button>
                </div>
              </div>

              {recentHosts.length > 0 && (
                <div className="lan-recent-section">
                  <span className="lan-field-label">{t('lan.recentHosts')}</span>
                  <div className="lan-recent-chips">
                    {recentHosts.map((host) => (
                      <button
                        key={host}
                        type="button"
                        className="lan-recent-chip"
                        disabled={isConnecting}
                        onClick={() => {
                          setAddressInput(host);
                          void onConnect(host);
                        }}
                      >
                        {host}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isNative && (
                <div className="lan-rooms-section">
                  <div className="lan-rooms-header">
                    <span className="lan-field-label">
                      {t('lan.discoveredRooms')}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-xs"
                      disabled={discovering}
                      onClick={() => void onRefreshRooms()}
                    >
                      {discovering ? t('lan.scanning') : t('lan.scanBtn')}
                    </button>
                  </div>
                  {discoveredRooms.length === 0 ? (
                    <p className="lan-muted-text">{t('lan.noRoomsFound')}</p>
                  ) : (
                    <div className="lan-rooms-list">
                      {discoveredRooms.map((room) => {
                        const target = `${room.ip}:${room.port}`;
                        return (
                          <button
                            key={target}
                            type="button"
                            className="lan-room-btn"
                            disabled={isConnecting}
                            onClick={() => {
                              setAddressInput(target);
                              void onConnect(target);
                            }}
                          >
                            <span className="lan-room-name">
                              {room.hostName}
                            </span>
                            <code className="lan-address-code">{target}</code>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </form>
          )}
        </>
      )}

      {displayError && (
        <p className="lan-error" role="alert">
          {displayError}
        </p>
      )}
    </dialog>
  );
}
