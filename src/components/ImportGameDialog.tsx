import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ChessComFetchError,
  fetchChessComArchiveGames,
  fetchRecentChessComGames,
  loadLastChessComUsername,
  parseChessComInput,
  saveLastChessComUsername,
  type ChessComArchiveInfo,
  type ChessComFetchErrorCode,
  type ChessComGameItem,
  type ChessComTimeClass,
} from '../game/chessComApi';
import type { ParseImportedGameResult } from '../game/chessHelpers';
import type { PlayerColor } from '../game/types';
import { useI18n } from '../i18n/I18nContext';
import type { TranslationKey } from '../i18n/translations';

export type ImportDialogTab = 'chesscom' | 'pgn';

export interface ImportedChessComSelection {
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
  const { locale, t } = useI18n();

  const [tab, setTab] = useState<ImportDialogTab>(initialTab);

  // FEN / PGN tab state
  const [text, setText] = useState('');
  const [autoReview, setAutoReview] = useState(true);
  const [pgnError, setPgnError] = useState<string | null>(null);

  // Chess.com tab state
  const [usernameInput, setUsernameInput] = useState('');
  const [activeUsername, setActiveUsername] = useState('');
  const [archives, setArchives] = useState<ChessComArchiveInfo[]>([]);
  const [selectedArchiveUrl, setSelectedArchiveUrl] = useState<string>('recent');
  const [games, setGames] = useState<ChessComGameItem[]>([]);
  const [timeClassFilter, setTimeClassFilter] = useState<'all' | ChessComTimeClass>('all');
  const [loading, setLoading] = useState(false);
  const [chessComError, setChessComError] = useState<string | null>(null);

  const abortFetch = () => {
    fetchAbortRef.current?.abort();
    fetchAbortRef.current = null;
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setTab(initialTab);
      setText('');
      setPgnError(null);
      setChessComError(null);
      setUsernameInput((prev) => prev || loadLastChessComUsername());
      dialog.showModal();
    } else if (!open && dialog.open) {
      abortFetch();
      setLoading(false);
      dialog.close();
    }
  }, [open, initialTab]);

  useEffect(() => {
    return () => {
      abortFetch();
    };
  }, []);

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
    if (timeClassFilter === 'all') return games;
    return games.filter((g) => g.timeClass === timeClassFilter);
  }, [games, timeClassFilter]);

  const selectChessComGame = (game: ChessComGameItem) => {
    setChessComError(null);
    const res = onImportChessComGame({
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
      } else {
        setChessComError(t('import.errGameUrlNeedsUsername'));
      }
      return;
    }

    const username = parsed.username;
    abortFetch();
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    setLoading(true);
    setTimeClassFilter('all');
    setSelectedArchiveUrl('recent');

    try {
      const result = await fetchRecentChessComGames(username, {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      saveLastChessComUsername(username);
      setActiveUsername(username);
      setArchives(result.archives);
      setGames(result.games);
    } catch (err) {
      if (controller.signal.aborted || isAbortError(err)) return;
      const code =
        err instanceof ChessComFetchError ? err.code : 'network';
      setChessComError(t(getFetchErrorKey(code)));
      setGames([]);
      setArchives([]);
    } finally {
      if (fetchAbortRef.current === controller) {
        fetchAbortRef.current = null;
        setLoading(false);
      }
    }
  };

  const handleArchiveChange = async (nextValue: string) => {
    setSelectedArchiveUrl(nextValue);
    if (!activeUsername) return;

    abortFetch();
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    setLoading(true);
    setChessComError(null);
    setTimeClassFilter('all');

    try {
      const list =
        nextValue === 'recent'
          ? (
              await fetchRecentChessComGames(activeUsername, {
                signal: controller.signal,
              })
            ).games
          : await fetchChessComArchiveGames(nextValue, activeUsername, {
              signal: controller.signal,
            });

      if (controller.signal.aborted) return;
      setGames(list);
      if (list.length === 0) {
        setChessComError(t('import.errNoGames'));
      }
    } catch (err) {
      if (controller.signal.aborted || isAbortError(err)) return;
      const code =
        err instanceof ChessComFetchError ? err.code : 'network';
      setChessComError(t(getFetchErrorKey(code)));
      setGames([]);
    } finally {
      if (fetchAbortRef.current === controller) {
        fetchAbortRef.current = null;
        setLoading(false);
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

          {chessComError && (
            <p className="import-error" role="alert">
              {chessComError}
            </p>
          )}

          {(games.length > 0 || archives.length > 0) && (
            <>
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
                    disabled={loading}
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
                    const metaParts = [
                      tcParts.join(' · '),
                      dateLabel,
                      game.openingName,
                    ].filter(Boolean);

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
                        </span>

                        <span className="chesscom-analyze-cta">
                          {t('import.analyzeAction')}
                        </span>
                      </button>
                    );
                  })}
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
