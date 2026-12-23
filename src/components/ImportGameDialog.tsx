import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ChessComFetchError,
  fetchChessComArchiveGames,
  fetchChessComPlayerProfile,
  fetchRecentChessComGames,
  findChessComGameById,
  loadLastChessComUsername,
  loadRecentChessComUsernames,
  parseChessComInput,
  removeRecentChessComUsername,
  saveRecentChessComUsername,
  type ChessComArchiveInfo,
  type ChessComFetchErrorCode,
  type ChessComGameItem,
  type ChessComPlayerProfile,
  type ChessComTermination,
  type ChessComTimeClass,
} from '../game/chessComApi';
import type { ParseImportedGameResult } from '../game/chessHelpers';
import type { PlayerColor } from '../game/types';
import { useI18n } from '../i18n/I18nContext';
import type { TranslationKey } from '../i18n/translations';

export type ImportDialogTab = 'chesscom' | 'pgn';

export interface ImportedChessComSelection {
  id?: string;
  url?: string;
  openingName?: string | null;
  scoreLabel?: '1-0' | '0-1' | '1/2-1/2';
  terminationLabel?: string;
  endTime?: number;
  pgn: string;
  orientation: PlayerColor;
  white: { name: string; rating?: number };
  black: { name: string; rating?: number };
}

interface ImportGameDialogProps {
  open: boolean;
  initialTab?: ImportDialogTab;
  onClose: () => void;
  onImportPgn: (input: string, autoReview: boolean) => ParseImportedGameResult;
  onImportChessComGame: (
    selection: ImportedChessComSelection
  ) => ParseImportedGameResult;
}

const TIME_CLASS_ORDER: ChessComTimeClass[] = [
  'bullet',
  'blitz',
  'rapid',
  'daily',
  'other',
];

function getTimeClassKey(tc: ChessComTimeClass): TranslationKey {
  switch (tc) {
    case 'bullet':
      return 'import.classBullet';
    case 'blitz':
      return 'import.classBlitz';
    case 'rapid':
      return 'import.classRapid';
    case 'daily':
      return 'import.classDaily';
    default:
      return 'import.classOther';
  }
}

function getTerminationKey(term: ChessComTermination): TranslationKey | null {
  switch (term) {
    case 'checkmate':
      return 'import.termCheckmate';
    case 'resigned':
      return 'import.termResigned';
    case 'timeout':
      return 'import.termTimeout';
    case 'abandoned':
      return 'import.termAbandoned';
    case 'draw':
      return 'import.termDraw';
    default:
      return null;
  }
}

function getFetchErrorKey(code: ChessComFetchErrorCode): TranslationKey {
  switch (code) {
    case 'empty_username':
      return 'import.errEmptyUsername';
    case 'invalid_username':
      return 'import.errInvalidUsername';
    case 'game_url_needs_username':
      return 'import.errGameUrlNeedsUsername';
    case 'not_found':
      return 'import.errUserNotFound';
    case 'no_games':
      return 'import.errNoGames';
    case 'rate_limited':
      return 'import.errRateLimited';
    default:
      return 'import.errNetwork';
  }
}

function formatScoreSymbol(score: ChessComGameItem['scoreLabel']): string {
  return score === '1/2-1/2' ? '½–½' : score;
}

function isAbortError(err: unknown): boolean {
  if (err instanceof DOMException && err.name === 'AbortError') return true;
  return Boolean(
    err && typeof err === 'object' && (err as { name?: string }).name === 'AbortError'
  );
}

export function ImportGameDialog({
  open,
  initialTab = 'chesscom',
  onClose,
  onImportPgn,
  onImportChessComGame,
}: ImportGameDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const autoLoadedRef = useRef(false);
  const { locale, t } = useI18n();

  const [tab, setTab] = useState<ImportDialogTab>(initialTab);

  // FEN / PGN tab state
  const [text, setText] = useState('');
  const [autoReview, setAutoReview] = useState(true);
  const [pgnError, setPgnError] = useState<string | null>(null);

  // Chess.com tab state
  const [usernameInput, setUsernameInput] = useState('');
  const [activeUsername, setActiveUsername] = useState('');
  const [recentUsers, setRecentUsers] = useState<string[]>(() =>
    loadRecentChessComUsernames()
  );
  const [profile, setProfile] = useState<ChessComPlayerProfile | null>(null);
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [archives, setArchives] = useState<ChessComArchiveInfo[]>([]);
  const [loadedArchivesCount, setLoadedArchivesCount] = useState(0);
  const [selectedArchiveUrl, setSelectedArchiveUrl] = useState<string>('recent');
  const [games, setGames] = useState<ChessComGameItem[]>([]);
  const [timeClassFilter, setTimeClassFilter] = useState<'all' | ChessComTimeClass>('all');
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | 'win' | 'loss' | 'draw'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [chessComError, setChessComError] = useState<string | null>(null);

  const abortFetch = useCallback(() => {
    fetchAbortRef.current?.abort();
    fetchAbortRef.current = null;
  }, []);

  const loadUserRecent = useCallback(
    async (username: string) => {
      abortFetch();
      const controller = new AbortController();
      fetchAbortRef.current = controller;

      setLoading(true);
      setLoadingMore(false);
      setChessComError(null);
      setTimeClassFilter('all');
      setOutcomeFilter('all');
      setSearchQuery('');
      setSelectedArchiveUrl('recent');
      setAvatarBroken(false);

      const profilePromise = fetchChessComPlayerProfile(username, {
        signal: controller.signal,
      }).catch(() => null);

      try {
        const result = await fetchRecentChessComGames(username, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        const updatedRecent = saveRecentChessComUsername(username);
        setRecentUsers(updatedRecent);
        setActiveUsername(username);
        setArchives(result.archives);
        setLoadedArchivesCount(result.loadedArchivesCount);
        setGames(result.games);

        const loadedProfile = await profilePromise;
        if (!controller.signal.aborted) {
          setProfile(loadedProfile);
        }
      } catch (err) {
        if (controller.signal.aborted || isAbortError(err)) return;
        const code = err instanceof ChessComFetchError ? err.code : 'network';
        setChessComError(t(getFetchErrorKey(code)));
        setGames([]);
        setArchives([]);
        setLoadedArchivesCount(0);
        setProfile(null);
      } finally {
        if (fetchAbortRef.current === controller) {
          fetchAbortRef.current = null;
          setLoading(false);
        }
      }
    },
    [abortFetch, t]
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setTab(initialTab);
      setText('');
      setPgnError(null);
      setChessComError(null);
      setRecentUsers(loadRecentChessComUsernames());
      const last = loadLastChessComUsername();
      setUsernameInput((prev) => prev || last);
      dialog.showModal();

      if (
        initialTab === 'chesscom' &&
        last &&
        games.length === 0 &&
        !autoLoadedRef.current
      ) {
        autoLoadedRef.current = true;
        void loadUserRecent(last);
      }
    } else if (!open && dialog.open) {
      abortFetch();
      setLoading(false);
      setLoadingMore(false);
      dialog.close();
    }
  }, [open, initialTab, games.length, loadUserRecent, abortFetch]);

  useEffect(() => {
    return () => {
      abortFetch();
    };
  }, [abortFetch]);

  const dateFormatter = useMemo(() => {
    const intlLocale = locale === 'tok' ? 'en' : locale;
    try {
      return new Intl.DateTimeFormat(intlLocale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return new Intl.DateTimeFormat('en', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    }
  }, [locale]);

  const availableTimeClasses = useMemo(() => {
    const present = new Set(games.map((g) => g.timeClass));
    return TIME_CLASS_ORDER.filter((tc) => present.has(tc));
  }, [games]);

  const filteredGames = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return games.filter((g) => {
      if (timeClassFilter !== 'all' && g.timeClass !== timeClassFilter) {
        return false;
      }
      if (outcomeFilter !== 'all' && g.playerOutcome !== outcomeFilter) {
        return false;
      }
      if (needle) {
        const hay = `${g.white.username} ${g.black.username} ${g.openingName ?? ''}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [games, timeClassFilter, outcomeFilter, searchQuery]);

  const getTerminationText = (term: ChessComTermination): string => {
    const key = getTerminationKey(term);
    return key ? t(key) : '';
  };

  const selectChessComGame = (game: ChessComGameItem) => {
    setChessComError(null);
    const res = onImportChessComGame({
      id: game.id,
      url: game.url,
      openingName: game.openingName,
      scoreLabel: game.scoreLabel,
      terminationLabel: getTerminationText(game.termination),
      endTime: game.endTime,
      pgn: game.pgn,
      orientation: game.searchedPlayerColor,
      white: { name: game.white.username, rating: game.white.rating },
      black: { name: game.black.username, rating: game.black.rating },
    });
    if (res.ok) {
      onClose();
      return;
    }
    setChessComError(t('import.errorInvalid'));
  };

  const handlePgnSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = onImportPgn(text, autoReview);
    if (res.ok) {
      onClose();
      return;
    }
    setPgnError(
      res.error === 'empty'
        ? t('import.errorEmpty')
        : t('import.errorInvalid')
    );
  };

  const handleChessComSearch = async (e: FormEvent) => {
    e.preventDefault();
    setChessComError(null);

    const parsed = parseChessComInput(usernameInput);
    if (parsed.kind === 'empty') {
      setChessComError(t('import.errEmptyUsername'));
      return;
    }
    if (parsed.kind === 'invalid') {
      setChessComError(t('import.errInvalidUsername'));
      return;
    }
    if (parsed.kind === 'game_url') {
      const matched = games.find((g) => g.id === parsed.gameId);
      if (matched) {
        selectChessComGame(matched);
        return;
      }

      const knownUser = activeUsername || loadLastChessComUsername();
      if (knownUser) {
        abortFetch();
        const controller = new AbortController();
        fetchAbortRef.current = controller;
        setLoading(true);
        try {
          const found = await findChessComGameById(knownUser, parsed.gameId, {
            signal: controller.signal,
            maxArchives: 4,
          });
          if (controller.signal.aborted) return;
          if (found) {
            selectChessComGame(found);
            return;
          }
        } catch (err) {
          if (controller.signal.aborted || isAbortError(err)) return;
        } finally {
          if (fetchAbortRef.current === controller) {
            fetchAbortRef.current = null;
            setLoading(false);
          }
        }
      }

      setChessComError(t('import.errGameUrlNeedsUsername'));
      return;
    }

    await loadUserRecent(parsed.username);
  };

  const handleArchiveChange = async (nextValue: string) => {
    setSelectedArchiveUrl(nextValue);
    if (!activeUsername) return;

    if (nextValue === 'recent') {
      await loadUserRecent(activeUsername);
      return;
    }

    abortFetch();
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    setLoading(true);
    setLoadingMore(false);
    setChessComError(null);
    setTimeClassFilter('all');
    setOutcomeFilter('all');

    try {
      const list = await fetchChessComArchiveGames(nextValue, activeUsername, {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setGames(list);
      if (list.length === 0) {
        setChessComError(t('import.errNoGames'));
      }
    } catch (err) {
      if (controller.signal.aborted || isAbortError(err)) return;
      const code = err instanceof ChessComFetchError ? err.code : 'network';
      setChessComError(t(getFetchErrorKey(code)));
      setGames([]);
    } finally {
      if (fetchAbortRef.current === controller) {
        fetchAbortRef.current = null;
        setLoading(false);
      }
    }
  };

  const handleLoadOlderMonth = async () => {
    if (
      !activeUsername ||
      selectedArchiveUrl !== 'recent' ||
      loadedArchivesCount >= archives.length
    ) {
      return;
    }
    const nextArchive = archives[loadedArchivesCount];
    if (!nextArchive) return;

    abortFetch();
    const controller = new AbortController();
    fetchAbortRef.current = controller;
    setLoadingMore(true);
    setChessComError(null);

    try {
      const olderGames = await fetchChessComArchiveGames(
        nextArchive.url,
        activeUsername,
        { signal: controller.signal }
      );
      if (controller.signal.aborted) return;

      setLoadedArchivesCount((prev) => prev + 1);
      setGames((prev) => {
        const map = new Map<string, ChessComGameItem>();
        for (const item of prev) map.set(item.id, item);
        for (const item of olderGames) {
          if (!map.has(item.id)) map.set(item.id, item);
        }
        return Array.from(map.values()).sort((a, b) => b.endTime - a.endTime);
      });
    } catch (err) {
      if (controller.signal.aborted || isAbortError(err)) return;
      const code = err instanceof ChessComFetchError ? err.code : 'network';
      setChessComError(t(getFetchErrorKey(code)));
    } finally {
      if (fetchAbortRef.current === controller) {
        fetchAbortRef.current = null;
        setLoadingMore(false);
      }
    }
  };

  const getOutcomeLabel = (outcome: ChessComGameItem['playerOutcome']) => {
    switch (outcome) {
      case 'win':
        return t('import.outcomeWin');
      case 'loss':
        return t('import.outcomeLoss');
      default:
        return t('import.outcomeDraw');
    }
  };

  const canLoadOlder =
    selectedArchiveUrl === 'recent' &&
    loadedArchivesCount < archives.length &&
    archives.length > 0;

  return (
    <dialog
      ref={dialogRef}
      className="import-dialog"
      aria-labelledby="import-dialog-title"
      closedby="any"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={onClose}
    >
      <header className="theme-dialog-header">
        <h1 id="import-dialog-title" className="dialog-title">
          {t('import.title')}
        </h1>
        <button
          type="button"
          className="btn btn-secondary btn-xs"
          onClick={onClose}
        >
          {t('common.close')}
        </button>
      </header>

      <div className="import-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'chesscom'}
          className={`import-tab-btn ${tab === 'chesscom' ? 'is-active' : ''}`}
          onClick={() => {
            setTab('chesscom');
            setPgnError(null);
          }}
        >
          {t('import.tabChessCom')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'pgn'}
          className={`import-tab-btn ${tab === 'pgn' ? 'is-active' : ''}`}
          onClick={() => {
            setTab('pgn');
            setChessComError(null);
          }}
        >
          {t('import.tabPgn')}
        </button>
      </div>

      {tab === 'chesscom' ? (
        <div className="chesscom-panel">
          <search>
            <form
              className="chesscom-search-form"
              onSubmit={handleChessComSearch}
            >
              <label
                htmlFor="chesscom-username-input"
                className="lan-field-label"
              >
                {t('import.chessComUsernameLabel')}
              </label>
              <div className="chesscom-input-row">
                <input
                  id="chesscom-username-input"
                  name="username"
                  type="text"
                  className="lan-input"
                  value={usernameInput}
                  onChange={(e) => {
                    setUsernameInput(e.target.value);
                    if (chessComError) setChessComError(null);
                  }}
                  placeholder={t('import.chessComUsernamePlaceholder')}
                  autoComplete="username"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="search"
                  aria-describedby="chesscom-username-hint"
                  autoFocus
                />
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={loading}
                >
                  {loading ? t('import.loadingBtn') : t('import.fetchBtn')}
                </button>
              </div>
              <p id="chesscom-username-hint" className="chesscom-hint">
                {t('import.chessComHint')}
              </p>
            </form>
          </search>

          {recentUsers.length > 0 && (
            <div className="chesscom-recent-row">
              <span className="chesscom-recent-label">
                {t('import.recentUsers')}:
              </span>
              <div className="chesscom-recent-chips">
                {recentUsers.map((user) => (
                  <span key={user} className="chesscom-recent-chip">
                    <button
                      type="button"
                      className={`chesscom-recent-name ${
                        activeUsername === user ? 'is-active' : ''
                      }`}
                      disabled={loading}
                      onClick={() => {
                        setUsernameInput(user);
                        void loadUserRecent(user);
                      }}
                    >
                      {user}
                    </button>
                    <button
                      type="button"
                      className="chesscom-recent-remove"
                      aria-label={t('import.removeRecent', { name: user })}
                      onClick={() =>
                        setRecentUsers(removeRecentChessComUsername(user))
                      }
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {profile && (
            <div className="chesscom-profile-card">
              {profile.avatar && !avatarBroken ? (
                <img
                  src={profile.avatar}
                  alt={profile.username}
                  className="chesscom-avatar"
                  onError={() => setAvatarBroken(true)}
                />
              ) : (
                <span className="chesscom-avatar-fallback" aria-hidden="true">
                  {profile.username.slice(0, 2).toUpperCase()}
                </span>
              )}
              <div className="chesscom-profile-info">
                <div className="chesscom-profile-name-row">
                  {profile.title && (
                    <span className="chesscom-title-badge">{profile.title}</span>
                  )}
                  <strong className="chesscom-profile-name">
                    {profile.username}
                  </strong>
                  {profile.name && (
                    <span className="chesscom-profile-realname">
                      {profile.name}
                    </span>
                  )}
                </div>
                <div className="chesscom-ratings-row">
                  {profile.ratings.bullet !== undefined && (
                    <span className="chesscom-rating-chip">
                      {t('import.classBullet')} <strong>{profile.ratings.bullet}</strong>
                    </span>
                  )}
                  {profile.ratings.blitz !== undefined && (
                    <span className="chesscom-rating-chip">
                      {t('import.classBlitz')} <strong>{profile.ratings.blitz}</strong>
                    </span>
                  )}
                  {profile.ratings.rapid !== undefined && (
                    <span className="chesscom-rating-chip">
                      {t('import.classRapid')} <strong>{profile.ratings.rapid}</strong>
                    </span>
                  )}
                  {profile.ratings.daily !== undefined && (
                    <span className="chesscom-rating-chip">
                      {t('import.classDaily')} <strong>{profile.ratings.daily}</strong>
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {chessComError && (
            <p className="import-error" role="alert">
              {chessComError}
            </p>
          )}

          {(games.length > 0 || archives.length > 0) && (
            <>
              <div className="chesscom-controls-stack">
                <input
                  type="search"
                  className="lan-input chesscom-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('import.searchPlaceholder')}
                  aria-label={t('import.searchPlaceholder')}
                />

                <div className="chesscom-filters-row">
                  <div
                    className="chesscom-filter-pills"
                    role="group"
                    aria-label={t('import.filterAll')}
                  >
                    <button
                      type="button"
                      className={`chesscom-filter-pill ${
                        timeClassFilter === 'all' ? 'is-selected' : ''
                      }`}
                      onClick={() => setTimeClassFilter('all')}
                    >
                      {t('import.filterAll')}
                    </button>
                    {availableTimeClasses.map((tc) => (
                      <button
                        key={tc}
                        type="button"
                        className={`chesscom-filter-pill ${
                          timeClassFilter === tc ? 'is-selected' : ''
                        }`}
                        onClick={() => setTimeClassFilter(tc)}
                      >
                        {t(getTimeClassKey(tc))}
                      </button>
                    ))}
                  </div>

                  {archives.length > 0 && (
                    <select
                      className="chesscom-month-select"
                      aria-label={t('import.archiveLabel')}
                      value={selectedArchiveUrl}
                      disabled={loading || loadingMore}
                      onChange={(e) => void handleArchiveChange(e.target.value)}
                    >
                      <option value="recent">{t('import.archiveRecent')}</option>
                      {archives.map((arch) => (
                        <option key={arch.url} value={arch.url}>
                          {arch.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="chesscom-filter-pills" role="group">
                  {(['all', 'win', 'loss', 'draw'] as const).map((out) => (
                    <button
                      key={out}
                      type="button"
                      className={`chesscom-filter-pill ${
                        outcomeFilter === out ? 'is-selected' : ''
                      }`}
                      onClick={() => setOutcomeFilter(out)}
                    >
                      {out === 'all'
                        ? t('import.outcomeAll')
                        : out === 'win'
                          ? t('import.outcomeWin')
                          : out === 'loss'
                            ? t('import.outcomeLoss')
                            : t('import.outcomeDraw')}
                    </button>
                  ))}
                </div>
              </div>

              <p className="chesscom-status" role="status" aria-live="polite">
                {loading
                  ? t('import.loadingBtn')
                  : t('import.gamesFound', { count: filteredGames.length })}
              </p>

              {filteredGames.length === 0 ? (
                <p className="chesscom-hint">{t('import.noFilteredGames')}</p>
              ) : (
                <div className="chesscom-games-list">
                  {filteredGames.map((game) => {
                    const whiteLabel = game.white.rating
                      ? `${game.white.username} (${game.white.rating})`
                      : game.white.username;
                    const blackLabel = game.black.rating
                      ? `${game.black.username} (${game.black.rating})`
                      : game.black.username;
                    const dateLabel =
                      game.endTime > 0
                        ? dateFormatter.format(new Date(game.endTime * 1000))
                        : '';
                    const tcParts = [
                      t(getTimeClassKey(game.timeClass)),
                      game.timeControl,
                    ].filter(Boolean);
                    const termText = getTerminationText(game.termination);
                    const movesText =
                      game.movesCount > 0
                        ? `${game.movesCount} ${t('common.movesUnit')}`
                        : '';
                    const metaParts = [
                      tcParts.join(' · '),
                      movesText,
                      termText,
                      dateLabel,
                    ].filter(Boolean);
                    const playerCap = game.chessComAccuracy
                      ? game.searchedPlayerColor === 'w'
                        ? game.chessComAccuracy.white
                        : game.chessComAccuracy.black
                      : null;

                    return (
                      <button
                        key={game.id}
                        type="button"
                        className="chesscom-game-row"
                        onClick={() => selectChessComGame(game)}
                      >
                        <span
                          className={`chesscom-outcome-badge is-${game.playerOutcome}`}
                        >
                          <span className="chesscom-outcome-text">
                            {getOutcomeLabel(game.playerOutcome)}
                          </span>
                          <span className="chesscom-outcome-score">
                            {formatScoreSymbol(game.scoreLabel)}
                          </span>
                        </span>

                        <span className="chesscom-game-main">
                          <span className="chesscom-matchup">
                            <span
                              className={`color-swatch chesscom-side-dot ${
                                game.searchedPlayerColor === 'w'
                                  ? 'is-white'
                                  : 'is-black'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="chesscom-players">
                              {whiteLabel} vs {blackLabel}
                            </span>
                          </span>
                          <span className="chesscom-meta">
                            {metaParts.join(' · ')}
                          </span>
                          {(game.openingName || playerCap !== null) && (
                            <span className="chesscom-sub-meta">
                              {game.openingName && (
                                <span className="chesscom-opening-tag">
                                  {game.openingName}
                                </span>
                              )}
                              {playerCap !== null && (
                                <span className="chesscom-cap-pill">
                                  {t('import.capBadge', {
                                    acc: playerCap.toFixed(1),
                                  })}
                                </span>
                              )}
                            </span>
                          )}
                        </span>

                        <span className="chesscom-analyze-cta">
                          {t('import.analyzeAction')}
                        </span>
                      </button>
                    );
                  })}

                  {canLoadOlder && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm btn-full chesscom-load-more-btn"
                      disabled={loadingMore || loading}
                      onClick={() => void handleLoadOlderMonth()}
                    >
                      {loadingMore
                        ? t('import.loadingBtn')
                        : t('import.loadMoreMonth', {
                            month: archives[loadedArchivesCount]?.label ?? '',
                          })}
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <form className="import-form" onSubmit={handlePgnSubmit}>
          <label htmlFor="import-pgn-textarea" className="lan-field-label">
            {t('import.pgnLabel')}
          </label>
          <textarea
            id="import-pgn-textarea"
            name="pgn"
            className="import-textarea"
            rows={6}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (pgnError) setPgnError(null);
            }}
            placeholder={t('import.placeholder')}
          />
          <label className="import-checkbox-row">
            <input
              type="checkbox"
              checked={autoReview}
              onChange={(e) => setAutoReview(e.target.checked)}
            />
            <span>{t('import.autoReviewLabel')}</span>
          </label>
          {pgnError && (
            <p className="import-error" role="alert">
              {pgnError}
            </p>
          )}
          <div className="import-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onClose}
            >
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              {t('import.loadBtn')}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
