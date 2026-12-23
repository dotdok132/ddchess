import { useMemo, useState } from 'react';
import { Chess, DEFAULT_POSITION } from 'chess.js';
import {
  BOT_ROSTER,
  BOT_TIERS,
  CUSTOM_BOT_ID,
  FEATURED_BOT_IDS,
  type BotProfile,
  type BotTierId,
} from '../engine/bots';
import type { BotBattleSpeed } from '../engine/botPersonality';
import { MAX_ELO, MIN_ELO } from '../engine/eloConfig';
import {
  countDefeatedBots,
  type BotProgressMap,
} from '../game/botProgress';
import { TIME_CONTROLS, type TimeControlId } from '../game/timeControl';
import type { GameStatusInfo, PlayerColor, SideChoice } from '../game/types';
import { useI18n } from '../i18n/I18nContext';
import {
  localizeBot,
  localizeBotCount,
  localizeEloLabel,
  localizeTierLabel,
} from '../i18n/translations';
import { BotAvatar } from './BotAvatar';
import { PieceIcon } from './ChessPieces';

export type BotsArenaMode = 'vs-bot' | 'bot-vs-bot';

const SPEED_OPTIONS: Array<{ value: BotBattleSpeed; label: string }> = [
  { value: 'slow', label: '0.5×' },
  { value: 'normal', label: '1×' },
  { value: 'fast', label: '2×' },
];

interface MainMenuProps {
  arenaMode: BotsArenaMode;
  onChangeArenaMode: (mode: BotsArenaMode) => void;
  selectedBotId: string;
  whiteBotId: string;
  blackBotId: string;
  customElo: number;
  selectedBot: BotProfile;
  selectedWhiteBot: BotProfile;
  selectedBlackBot: BotProfile;
  sideChoice: SideChoice;
  timeControlId: TimeControlId;
  battleSpeed: BotBattleSpeed;
  botProgress: BotProgressMap;
  engineReady: boolean;
  engineError: string | null;
  canResume: boolean;
  previewFen?: string;
  activeBot: BotProfile;
  activeMovesCount: number;
  activePlayerColor: PlayerColor;
  activeStatus: GameStatusInfo;
  onSelectBotId: (botId: string) => void;
  onSelectWhiteBotId: (botId: string) => void;
  onSelectBlackBotId: (botId: string) => void;
  onSwapBattleBots: () => void;
  onChangeCustomElo: (elo: number) => void;
  onChangeSideChoice: (side: SideChoice) => void;
  onChangeTimeControl: (tc: TimeControlId) => void;
  onChangeBattleSpeed: (speed: BotBattleSpeed) => void;
  onStartGame: () => void;
  onStartBotVsBot: () => void;
  onResumeGame: () => void;
  onOpenTheme: () => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

export function MainMenu({
  arenaMode,
  onChangeArenaMode,
  selectedBotId,
  whiteBotId,
  blackBotId,
  customElo,
  selectedBot,
  selectedWhiteBot,
  selectedBlackBot,
  sideChoice,
  timeControlId,
  battleSpeed,
  botProgress,
  canResume,
  previewFen,
  activeBot,
  activePlayerColor,
  onSelectBotId,
  onSelectWhiteBotId,
  onSelectBlackBotId,
  onSwapBattleBots,
  onChangeCustomElo,
  onChangeSideChoice,
  onChangeTimeControl,
  onChangeBattleSpeed,
  onStartGame,
  onStartBotVsBot,
  onResumeGame,
  onOpenTheme,
}: MainMenuProps) {
  const { locale, t } = useI18n();
  const [activeSlot, setActiveSlot] = useState<'w' | 'b'>('w');
  const [expandedTiers, setExpandedTiers] = useState<Set<BotTierId>>(
    () => new Set<BotTierId>([selectedBot.tier])
  );

  const isBattle = arenaMode === 'bot-vs-bot';
  const activeSelectionId = isBattle
    ? activeSlot === 'w'
      ? whiteBotId
      : blackBotId
    : selectedBotId;

  const boardOrientation: PlayerColor = isBattle
    ? 'w'
    : canResume
      ? activePlayerColor
      : sideChoice === 'b'
        ? 'b'
        : 'w';

  const boardSquares = useMemo(() => {
    const fen = previewFen ?? DEFAULT_POSITION;
    const matrix = new Chess(fen).board();
    const ranks = boardOrientation === 'w' ? RANKS : [...RANKS].reverse();
    const files = boardOrientation === 'w' ? FILES : [...FILES].reverse();

    const list: Array<{
      square: string;
      rank: string;
      file: string;
      isDark: boolean;
      showRankLabel: boolean;
      showFileLabel: boolean;
      piece: { color: PlayerColor; type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k' } | null;
    }> = [];

    for (let rIdx = 0; rIdx < 8; rIdx++) {
      for (let fIdx = 0; fIdx < 8; fIdx++) {
        const rank = ranks[rIdx];
        const file = files[fIdx];
        const boardRow = 8 - Number(rank);
        const boardCol = FILES.indexOf(file);
        const cell = matrix[boardRow][boardCol];

        list.push({
          square: `${file}${rank}`,
          rank,
          file,
          isDark: (boardRow + boardCol) % 2 === 1,
          showRankLabel: fIdx === 0,
          showFileLabel: rIdx === 7,
          piece: cell ? { color: cell.color, type: cell.type } : null,
        });
      }
    }
    return list;
  }, [previewFen, boardOrientation]);

  const featuredBots = useMemo(
    () =>
      FEATURED_BOT_IDS.map((id) => BOT_ROSTER.find((b) => b.id === id)).filter(
        (b): b is BotProfile => Boolean(b)
      ),
    []
  );

  const toggleTier = (tierId: BotTierId) => {
    setExpandedTiers((prev) => {
      const next = new Set(prev);
      if (next.has(tierId)) {
        next.delete(tierId);
      } else {
        next.add(tierId);
      }
      return next;
    });
  };

  const assignBotId = (botId: string) => {
    if (isBattle) {
      if (activeSlot === 'w') {
        onSelectWhiteBotId(botId);
      } else {
        onSelectBlackBotId(botId);
      }
    } else {
      onSelectBotId(botId);
    }
  };

  const handleSelectBot = (bot: BotProfile) => {
    assignBotId(bot.id);
    setExpandedTiers((prev) => {
      const next = new Set(prev);
      next.add(bot.tier);
      return next;
    });
  };

  const isCustomSelected = activeSelectionId === CUSTOM_BOT_ID;
  const selectedLoc = localizeBot(selectedBot, locale);
  const whiteLoc = localizeBot(selectedWhiteBot, locale);
  const blackLoc = localizeBot(selectedBlackBot, locale);
  const activeLoc = localizeBot(activeBot, locale);

  const topStageBot = isBattle ? selectedBlackBot : selectedBot;
  const topStageLoc = isBattle ? blackLoc : selectedLoc;
  const defeatedCount = useMemo(
    () =>
      countDefeatedBots(
        botProgress,
        BOT_ROSTER.map((b) => b.id)
      ),
    [botProgress]
  );

  return (
    <div className="bots-workspace">
      <div className="bots-board-stage" aria-hidden="true">
        <div className="bots-stage-stack">
          <div className="player-banner">
            <div className="player-identity">
              <BotAvatar
                avatar={topStageBot.avatar}
                className="banner-bot-avatar"
              />
              <div className="player-name-row">
                <span className="player-name">{topStageLoc.name}</span>
                <span className="elo-inline">({topStageBot.elo})</span>
              </div>
            </div>
          </div>

          <div className="chess-board preview-stage-board">
            {boardSquares.map((sq) => (
              <div
                key={sq.square}
                className={`square ${
                  sq.isDark ? 'square-dark' : 'square-light'
                }`}
              >
                {sq.showRankLabel && (
                  <span className="coord-label coord-rank">{sq.rank}</span>
                )}
                {sq.showFileLabel && (
                  <span className="coord-label coord-file">{sq.file}</span>
                )}
                {sq.piece && (
                  <PieceIcon
                    color={sq.piece.color}
                    type={sq.piece.type}
                    className="board-piece"
                  />
                )}
              </div>
            ))}
          </div>

          <div className="player-banner">
            <div className="player-identity">
              {isBattle ? (
                <>
                  <BotAvatar
                    avatar={selectedWhiteBot.avatar}
                    className="banner-bot-avatar"
                  />
                  <div className="player-name-row">
                    <span className="player-name">{whiteLoc.name}</span>
                    <span className="elo-inline">({selectedWhiteBot.elo})</span>
                  </div>
                </>
              ) : (
                <>
                  <span
                    className={`color-swatch ${
                      boardOrientation === 'w' ? 'is-white' : 'is-black'
                    }`}
                  />
                  <span className="player-name">{t('common.you')}</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <aside className="bots-panel" aria-label={t('bots.aria')}>
        <header className="bots-panel-header">
          <div className="bots-header-left">
            <h1 className="bots-panel-title">{t('bots.title')}</h1>
            <div
              className="bots-mode-switch"
              role="group"
              aria-label={t('bots.modeAria')}
            >
              <button
                type="button"
                className={`bots-mode-btn ${!isBattle ? 'is-active' : ''}`}
                onClick={() => onChangeArenaMode('vs-bot')}
              >
                {t('bots.modeVsBot')}
              </button>
              <button
                type="button"
                className={`bots-mode-btn ${isBattle ? 'is-active' : ''}`}
                onClick={() => onChangeArenaMode('bot-vs-bot')}
              >
                {t('bots.modeBattle')}
              </button>
            </div>
          </div>
          <div className="bots-header-actions">
            <span
              className="bots-progress-pill"
              title={t('bots.defeatedCount', {
                count: defeatedCount,
                total: BOT_ROSTER.length,
              })}
            >
              👑 {defeatedCount}/{BOT_ROSTER.length}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-xs theme-trigger-btn"
              onClick={onOpenTheme}
              title={t('theme.dialogTitle')}
            >
              <span className="theme-btn-swatch" aria-hidden="true" />
              <span>{t('theme.btnLabel')}</span>
            </button>
            {canResume && (
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={onResumeGame}
              >
                {t('bots.toGame', { name: activeLoc.name })}
              </button>
            )}
          </div>
        </header>

        {!isBattle ? (
          <div className="bot-hero-block">
            <div className="bot-speech-header">
              <BotAvatar
                avatar={selectedBot.avatar}
                className="bot-hero-avatar"
              />
              <div className="speech-bubble">{selectedLoc.quote}</div>
            </div>

            <div className="bot-hero-meta">
              <div className="bot-hero-name-row">
                <span className="bot-hero-name">{selectedLoc.name}</span>
                <span className="bot-hero-elo">{selectedBot.elo}</span>
                <span className="bot-style-tag">{selectedLoc.styleName}</span>
              </div>
              <p className="bot-hero-bio">{selectedLoc.bio}</p>
              <div className="bot-trait-chips">
                {selectedLoc.traits.map((trait) => (
                  <span key={trait} className="bot-trait-chip">
                    {trait}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="battle-matchup-block">
            <button
              type="button"
              className={`battle-slot-card ${activeSlot === 'w' ? 'is-active' : ''}`}
              onClick={() => setActiveSlot('w')}
            >
              <span className="battle-slot-side">
                <span className="color-swatch is-white" aria-hidden="true" />
                {t('common.white')}
              </span>
              <div className="battle-slot-body">
                <BotAvatar
                  avatar={selectedWhiteBot.avatar}
                  className="battle-slot-avatar"
                />
                <div className="battle-slot-info">
                  <span className="battle-slot-name">{whiteLoc.name}</span>
                  <span className="battle-slot-elo">
                    {selectedWhiteBot.elo} · {whiteLoc.traits[0]}
                  </span>
                </div>
              </div>
            </button>

            <button
              type="button"
              className="btn btn-icon battle-swap-btn"
              onClick={onSwapBattleBots}
              title={t('bots.swapSides')}
              aria-label={t('bots.swapSides')}
            >
              ⇄
            </button>

            <button
              type="button"
              className={`battle-slot-card ${activeSlot === 'b' ? 'is-active' : ''}`}
              onClick={() => setActiveSlot('b')}
            >
              <span className="battle-slot-side">
                <span className="color-swatch is-black" aria-hidden="true" />
                {t('common.black')}
              </span>
              <div className="battle-slot-body">
                <BotAvatar
                  avatar={selectedBlackBot.avatar}
                  className="battle-slot-avatar"
                />
                <div className="battle-slot-info">
                  <span className="battle-slot-name">{blackLoc.name}</span>
                  <span className="battle-slot-elo">
                    {selectedBlackBot.elo} · {blackLoc.traits[0]}
                  </span>
                </div>
              </div>
            </button>
          </div>
        )}

        <div className="featured-bots-section">
          <div
            className="featured-bots-row"
            role="group"
            aria-label={t('bots.featuredAria')}
          >
            {featuredBots.map((bot) => {
              const isSelected = activeSelectionId === bot.id;
              const botLoc = localizeBot(bot, locale);
              const isDefeated = (botProgress[bot.id]?.wins ?? 0) > 0;
              return (
                <button
                  key={bot.id}
                  type="button"
                  className={`featured-bot-tile ${
                    isSelected ? 'is-selected' : ''
                  }`}
                  onClick={() => handleSelectBot(bot)}
                  title={`${botLoc.name} (${bot.elo})`}
                >
                  {isDefeated && (
                    <span
                      className="bot-crown-badge"
                      title={t('bots.defeatedBadge')}
                      aria-label={t('bots.defeatedBadge')}
                    >
                      👑
                    </span>
                  )}
                  <BotAvatar
                    avatar={bot.avatar}
                    className="featured-bot-avatar"
                  />
                  <span className="featured-bot-elo">{bot.elo}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bots-accordion-scroll">
          <div className="bots-section-caption">
            {isBattle
              ? activeSlot === 'w'
                ? t('bots.pickForWhite')
                : t('bots.pickForBlack')
              : t('bots.allBots')}
          </div>

          <div className="bot-accordion">
            {BOT_TIERS.map((tier) => {
              const botsInTier = BOT_ROSTER.filter((b) => b.tier === tier.id);
              const isExpanded = expandedTiers.has(tier.id);
              const repBot = botsInTier[0];

              return (
                <div key={tier.id} className="tier-accordion-group">
                  <button
                    type="button"
                    className="tier-accordion-header"
                    aria-expanded={isExpanded}
                    onClick={() => toggleTier(tier.id)}
                  >
                    <BotAvatar
                      avatar={repBot.avatar}
                      className="tier-rep-avatar"
                    />
                    <span className="tier-title">
                      {localizeTierLabel(tier.id, locale)}
                    </span>
                    <span className="tier-count">
                      {localizeBotCount(botsInTier.length, locale)}
                    </span>
                    <span className="tier-chevron" aria-hidden="true">
                      {isExpanded ? '▾' : '▸'}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="tier-bots-list">
                      {botsInTier.map((bot) => {
                        const isSelected = activeSelectionId === bot.id;
                        const botLoc = localizeBot(bot, locale);
                        const isDefeated = (botProgress[bot.id]?.wins ?? 0) > 0;
                        return (
                          <button
                            key={bot.id}
                            type="button"
                            className={`bot-row ${
                              isSelected ? 'is-selected' : ''
                            }`}
                            onClick={() => assignBotId(bot.id)}
                          >
                            <BotAvatar
                              avatar={bot.avatar}
                              className="bot-row-avatar"
                            />
                            <div className="bot-row-info">
                              <span className="bot-row-name">
                                {botLoc.name}
                                {isDefeated && (
                                  <span
                                    className="bot-row-crown"
                                    title={t('bots.defeatedBadge')}
                                  >
                                    {' '}
                                    👑
                                  </span>
                                )}
                              </span>
                              <span className="bot-row-bio">
                                {botLoc.styleName} · {botLoc.bio}
                              </span>
                            </div>
                            <span className="bot-row-elo">{bot.elo}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            <div className="tier-accordion-group">
              <button
                type="button"
                className={`bot-row ${isCustomSelected ? 'is-selected' : ''}`}
                onClick={() => assignBotId(CUSTOM_BOT_ID)}
              >
                <BotAvatar avatar="custom" className="bot-row-avatar" />
                <div className="bot-row-info">
                  <span className="bot-row-name">{t('bots.customTitle')}</span>
                  <span className="bot-row-bio">{t('bots.customBio')}</span>
                </div>
                <span className="bot-row-elo">{customElo}</span>
              </button>

              {isCustomSelected && (
                <div className="custom-elo-drawer">
                  <div className="elo-readout-row">
                    <span className="elo-tier-label">
                      {localizeEloLabel(customElo, locale)}
                    </span>
                    <span className="elo-numeral elo-numeral-sm">
                      {customElo}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={MIN_ELO}
                    max={MAX_ELO}
                    step={25}
                    value={customElo}
                    aria-label={t('bots.customSliderAria')}
                    className="elo-slider"
                    onChange={(e) => onChangeCustomElo(Number(e.target.value))}
                  />
                  <div className="elo-range-ticks">
                    <span>300</span>
                    <span>1200</span>
                    <span>2100</span>
                    <span>3000</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <footer className="bots-panel-footer">
          {!isBattle ? (
            <>
              <div className="bots-side-bar">
                <span className="field-label">{t('bots.sideLabel')}</span>
                <div
                  className="side-icon-picker"
                  role="group"
                  aria-label={t('home.sideAria')}
                >
                  <button
                    type="button"
                    className={`side-icon-btn ${
                      sideChoice === 'w' ? 'is-selected' : ''
                    }`}
                    onClick={() => onChangeSideChoice('w')}
                    title={t('bots.playWhite')}
                    aria-label={t('bots.playWhite')}
                  >
                    <PieceIcon color="w" type="k" className="side-icon-svg" />
                  </button>
                  <button
                    type="button"
                    className={`side-icon-btn ${
                      sideChoice === 'random' ? 'is-selected' : ''
                    }`}
                    onClick={() => onChangeSideChoice('random')}
                    title={t('common.randomFull')}
                    aria-label={t('common.randomFull')}
                  >
                    <span className="side-random-q">?</span>
                  </button>
                  <button
                    type="button"
                    className={`side-icon-btn ${
                      sideChoice === 'b' ? 'is-selected' : ''
                    }`}
                    onClick={() => onChangeSideChoice('b')}
                    title={t('bots.playBlack')}
                    aria-label={t('bots.playBlack')}
                  >
                    <PieceIcon color="b" type="k" className="side-icon-svg" />
                  </button>
                </div>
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

              <button
                type="button"
                className="btn btn-primary btn-full bots-play-cta"
                onClick={onStartGame}
              >
                {t('bots.startPlay')}
              </button>
            </>
          ) : (
            <>
              <div className="bots-side-bar">
                <span className="field-label">
                  {t('bots.battleSpeedLabel')}
                </span>
                <div
                  className="segmented-control battle-speed-picker"
                  role="group"
                  aria-label={t('bots.battleSpeedAria')}
                >
                  {SPEED_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`segment-btn ${
                        battleSpeed === opt.value ? 'is-selected' : ''
                      }`}
                      onClick={() => onChangeBattleSpeed(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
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

              <button
                type="button"
                className="btn btn-primary btn-full bots-play-cta"
                onClick={onStartBotVsBot}
              >
                {t('bots.startBattle', {
                  white: whiteLoc.name,
                  black: blackLoc.name,
                })}
              </button>
            </>
          )}
        </footer>
      </aside>
    </div>
  );
}
