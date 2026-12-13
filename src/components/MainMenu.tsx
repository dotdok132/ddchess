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
import { MAX_ELO, MIN_ELO, getEloLabel } from '../engine/eloConfig';
import type { GameStatusInfo, PlayerColor, SideChoice } from '../game/types';
import { BotAvatar } from './BotAvatar';
import { PieceIcon } from './ChessPieces';

interface MainMenuProps {
  selectedBotId: string;
  customElo: number;
  selectedBot: BotProfile;
  sideChoice: SideChoice;
  engineReady: boolean;
  engineError: string | null;
  canResume: boolean;
  previewFen?: string;
  activeBot: BotProfile;
  activeMovesCount: number;
  activePlayerColor: PlayerColor;
  activeStatus: GameStatusInfo;
  onSelectBotId: (botId: string) => void;
  onChangeCustomElo: (elo: number) => void;
  onChangeSideChoice: (side: SideChoice) => void;
  onStartGame: () => void;
  onResumeGame: () => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

function getBotCountLabel(count: number): string {
  if (count === 1) return '1 бот';
  if (count >= 2 && count <= 4) return `${count} бота`;
  return `${count} ботов`;
}

export function MainMenu({
  selectedBotId,
  customElo,
  selectedBot,
  sideChoice,
  canResume,
  previewFen,
  activeBot,
  activePlayerColor,
  onSelectBotId,
  onChangeCustomElo,
  onChangeSideChoice,
  onStartGame,
  onResumeGame,
}: MainMenuProps) {
  const [expandedTiers, setExpandedTiers] = useState<Set<BotTierId>>(
    () => new Set<BotTierId>([selectedBot.tier])
  );

  const boardOrientation: PlayerColor = canResume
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

  const handleSelectBot = (bot: BotProfile) => {
    onSelectBotId(bot.id);
    setExpandedTiers((prev) => {
      const next = new Set(prev);
      next.add(bot.tier);
      return next;
    });
  };

  const isCustomSelected = selectedBotId === CUSTOM_BOT_ID;

  return (
    <div className="bots-workspace">
      <div className="bots-board-stage" aria-hidden="true">
        <div className="bots-stage-stack">
          <div className="player-banner">
            <div className="player-identity">
              <BotAvatar
                avatar={selectedBot.avatar}
                className="banner-bot-avatar"
              />
              <div className="player-name-row">
                <span className="player-name">{selectedBot.name}</span>
                <span className="elo-inline">({selectedBot.elo})</span>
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
              <span
                className={`color-swatch ${
                  boardOrientation === 'w' ? 'is-white' : 'is-black'
                }`}
              />
              <span className="player-name">Вы</span>
            </div>
          </div>
        </div>
      </div>

      <aside className="bots-panel" aria-label="Выбор бота">
        <header className="bots-panel-header">
          <h1 className="bots-panel-title">Боты</h1>
          {canResume && (
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={onResumeGame}
            >
              К партии ({activeBot.name}) →
            </button>
          )}
        </header>

        <div className="bot-hero-block">
          <div className="bot-speech-header">
            <BotAvatar
              avatar={selectedBot.avatar}
              className="bot-hero-avatar"
            />
            <div className="speech-bubble">{selectedBot.quote}</div>
          </div>

          <div className="bot-hero-meta">
            <div className="bot-hero-name-row">
              <span className="bot-hero-name">{selectedBot.name}</span>
              <span className="bot-hero-elo">{selectedBot.elo}</span>
            </div>
            <p className="bot-hero-bio">{selectedBot.bio}</p>
          </div>
        </div>

        <div className="featured-bots-section">
          <div className="featured-bots-row" role="group" aria-label="Популярные боты">
            {featuredBots.map((bot) => {
              const isSelected = selectedBotId === bot.id;
              return (
                <button
                  key={bot.id}
                  type="button"
                  className={`featured-bot-tile ${
                    isSelected ? 'is-selected' : ''
                  }`}
                  onClick={() => handleSelectBot(bot)}
                  title={`${bot.name} (${bot.elo})`}
                >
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
          <div className="bots-section-caption">Все боты</div>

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
                    <span className="tier-title">{tier.label}</span>
                    <span className="tier-count">
                      {getBotCountLabel(botsInTier.length)}
                    </span>
                    <span className="tier-chevron" aria-hidden="true">
                      {isExpanded ? '▾' : '▸'}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="tier-bots-list">
                      {botsInTier.map((bot) => {
                        const isSelected = selectedBotId === bot.id;
                        return (
                          <button
                            key={bot.id}
                            type="button"
                            className={`bot-row ${
                              isSelected ? 'is-selected' : ''
                            }`}
                            onClick={() => onSelectBotId(bot.id)}
                          >
                            <BotAvatar
                              avatar={bot.avatar}
                              className="bot-row-avatar"
                            />
                            <div className="bot-row-info">
                              <span className="bot-row-name">{bot.name}</span>
                              <span className="bot-row-bio">{bot.bio}</span>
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
                onClick={() => onSelectBotId(CUSTOM_BOT_ID)}
              >
                <BotAvatar avatar="custom" className="bot-row-avatar" />
                <div className="bot-row-info">
                  <span className="bot-row-name">Свой рейтинг</span>
                  <span className="bot-row-bio">
                    Точная настройка от 300 до 3000 Эло
                  </span>
                </div>
                <span className="bot-row-elo">{customElo}</span>
              </button>

              {isCustomSelected && (
                <div className="custom-elo-drawer">
                  <div className="elo-readout-row">
                    <span className="elo-tier-label">
                      {getEloLabel(customElo)}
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
                    aria-label="Свой рейтинг Эло"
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
          <div className="bots-side-bar">
            <span className="field-label">Сторона</span>
            <div className="side-icon-picker" role="group" aria-label="Цвет фигур">
              <button
                type="button"
                className={`side-icon-btn ${
                  sideChoice === 'w' ? 'is-selected' : ''
                }`}
                onClick={() => onChangeSideChoice('w')}
                title="Играть белыми"
                aria-label="Играть белыми"
              >
                <PieceIcon color="w" type="k" className="side-icon-svg" />
              </button>
              <button
                type="button"
                className={`side-icon-btn ${
                  sideChoice === 'random' ? 'is-selected' : ''
                }`}
                onClick={() => onChangeSideChoice('random')}
                title="Случайный цвет"
                aria-label="Случайный цвет"
              >
                <span className="side-random-q">?</span>
              </button>
              <button
                type="button"
                className={`side-icon-btn ${
                  sideChoice === 'b' ? 'is-selected' : ''
                }`}
                onClick={() => onChangeSideChoice('b')}
                title="Играть чёрными"
                aria-label="Играть чёрными"
              >
                <PieceIcon color="b" type="k" className="side-icon-svg" />
              </button>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-full bots-play-cta"
            onClick={onStartGame}
          >
            Играть
          </button>
        </footer>
      </aside>
    </div>
  );
}
