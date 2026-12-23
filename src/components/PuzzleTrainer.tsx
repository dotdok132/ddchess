import { useCallback, useEffect, useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { analyzePositionStatus } from '../game/chessHelpers';
import {
  OFFLINE_PUZZLES,
  savePuzzleSolved,
  type PuzzleProgress,
} from '../game/puzzles';
import { classifyMoveSound, playChessSound } from '../game/soundEffects';
import type { MoveRecord, PlayerColor, PromotionPiece } from '../game/types';
import { useI18n } from '../i18n/I18nContext';
import { localizePuzzle } from '../i18n/translations';
import { ChessBoard } from './ChessBoard';

interface PuzzleTrainerProps {
  progress: PuzzleProgress;
  soundEnabled?: boolean;
  onProgressChange: (next: PuzzleProgress) => void;
}

export function PuzzleTrainer({
  progress,
  soundEnabled = true,
  onProgressChange,
}: PuzzleTrainerProps) {
  const { locale, t } = useI18n();
  const initialIdx = useMemo(() => {
    const unsolved = OFFLINE_PUZZLES.findIndex(
      (p) => !progress.solvedIds.includes(p.id)
    );
    return unsolved >= 0 ? unsolved : 0;
  }, [progress.solvedIds]);

  const [puzzleIdx, setPuzzleIdx] = useState<number>(initialIdx);
  const puzzle = OFFLINE_PUZZLES[puzzleIdx];

  const [moves, setMoves] = useState<MoveRecord[]>([]);
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [status, setStatus] = useState<'solving' | 'wrong' | 'solved'>(
    'solving'
  );
  const [hintSquare, setHintSquare] = useState<Square | null>(null);

  const sideToMove: PlayerColor = useMemo(() => {
    const turn = puzzle.fen.split(' ')[1];
    return turn === 'b' ? 'b' : 'w';
  }, [puzzle.fen]);

  const currentFen =
    moves.length === 0 ? puzzle.fen : moves[moves.length - 1].fenAfter;

  const positionStatus = useMemo(
    () => analyzePositionStatus(currentFen),
    [currentFen]
  );

  const resetPuzzle = useCallback(() => {
    setMoves([]);
    setStepIdx(0);
    setStatus('solving');
    setHintSquare(null);
  }, []);

  const selectPuzzle = useCallback((idx: number) => {
    setPuzzleIdx(idx);
    setMoves([]);
    setStepIdx(0);
    setStatus('solving');
    setHintSquare(null);
  }, []);

  // Automatically play opponent reply in multi-move puzzles
  useEffect(() => {
    if (status !== 'solving') return;
    if (stepIdx % 2 === 1 && stepIdx < puzzle.solution.length) {
      const replyUci = puzzle.solution[stepIdx];
      const timer = setTimeout(() => {
        const chess = new Chess(currentFen);
        const from = replyUci.slice(0, 2) as Square;
        const to = replyUci.slice(2, 4) as Square;
        const promotion = replyUci[4] as PromotionPiece | undefined;
        const res = chess.move({ from, to, promotion });
        if (!res) return;

        const record: MoveRecord = {
          ply: moves.length + 1,
          san: res.san,
          uci: replyUci,
          from: res.from,
          to: res.to,
          color: res.color,
          piece: res.piece,
          captured: res.captured,
          promotion: res.promotion as PromotionPiece | undefined,
          fenAfter: chess.fen(),
        };
        playChessSound(
          classifyMoveSound(record, analyzePositionStatus(chess)),
          soundEnabled
        );

        setMoves((prev) => [...prev, record]);
        setStepIdx((s) => s + 1);
      }, 280);
      return () => clearTimeout(timer);
    }
  }, [status, stepIdx, puzzle.solution, currentFen, moves.length, soundEnabled]);

  const handlePuzzleMove = useCallback(
    (from: Square, to: Square): boolean => {
      if (status === 'solved' || stepIdx % 2 === 1) return false;
      const expectedUci = puzzle.solution[stepIdx];
      if (!expectedUci) return false;

      const chess = new Chess(currentFen);
      const promo = expectedUci[4] as PromotionPiece | undefined;
      const result = chess.move({ from, to, promotion: promo ?? 'q' });
      if (!result) return false;

      const playedUci = `${result.from}${result.to}${result.promotion ?? ''}`;
      if (playedUci !== expectedUci) {
        playChessSound('illegal', soundEnabled);
        setStatus('wrong');
        return false;
      }

      const record: MoveRecord = {
        ply: moves.length + 1,
        san: result.san,
        uci: playedUci,
        from: result.from,
        to: result.to,
        color: result.color,
        piece: result.piece,
        captured: result.captured,
        promotion: result.promotion as PromotionPiece | undefined,
        fenAfter: chess.fen(),
      };

      const nextStep = stepIdx + 1;
      setMoves((prev) => [...prev, record]);
      setStepIdx(nextStep);
      setHintSquare(null);

      if (nextStep >= puzzle.solution.length) {
        playChessSound('win', soundEnabled);
        setStatus('solved');
        onProgressChange(savePuzzleSolved(puzzle.id));
      } else {
        playChessSound(
          classifyMoveSound(record, analyzePositionStatus(chess)),
          soundEnabled
        );
        setStatus('solving');
      }

      return true;
    },
    [
      status,
      stepIdx,
      puzzle.solution,
      puzzle.id,
      currentFen,
      moves.length,
      soundEnabled,
      onProgressChange,
    ]
  );

  const showHint = () => {
    const expected = puzzle.solution[stepIdx];
    if (!expected) return;
    setHintSquare(expected.slice(0, 2) as Square);
  };

  const nextPuzzle = () => {
    selectPuzzle((puzzleIdx + 1) % OFFLINE_PUZZLES.length);
  };

  const isSolvedEver = progress.solvedIds.includes(puzzle.id);
  const puzzleLoc = localizePuzzle(puzzle, locale);

  return (
    <div className="puzzle-workspace">
      <div className="puzzle-board-col">
        <div className="puzzle-board-wrap">
          <div className="puzzle-turn-bar">
            <span
              className={`color-swatch ${
                sideToMove === 'w' ? 'is-white' : 'is-black'
              }`}
              aria-hidden="true"
            />
            <span>
              {status === 'solved'
                ? t('puzzles.solvedBanner')
                : status === 'wrong'
                  ? t('puzzles.wrongBanner')
                  : sideToMove === 'w'
                    ? t('puzzles.whiteToMove')
                    : t('puzzles.blackToMove')}
            </span>
          </div>

          <ChessBoard
            fen={currentFen}
            viewIndex={moves.length}
            orientation={sideToMove}
            controllableColor={sideToMove}
            canInteract={status !== 'solved' && stepIdx % 2 === 0}
            isViewingHistory={false}
            lastMove={moves.length > 0 ? moves[moves.length - 1] : null}
            kingSquareInCheck={positionStatus.kingSquareInCheck}
            hintSquare={hintSquare}
            onMove={handlePuzzleMove}
            onJumpToLive={() => {}}
          />
        </div>
      </div>

      <aside className="puzzle-sidebar">
        <section className="panel">
          <header className="panel-header">
            <div>
              <h1 className="panel-title">{puzzleLoc.title}</h1>
              <p className="elo-tier-label">
                {t('puzzles.ratingLine', { rating: puzzle.rating })}
                {isSolvedEver ? t('puzzles.solvedBadge') : ''}
              </p>
            </div>
            <span className="elo-numeral elo-numeral-sm">{puzzle.rating}</span>
          </header>

          <p className="opponent-bio">{puzzleLoc.description}</p>

          <div className="controls-secondary-row">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={showHint}
              disabled={status === 'solved'}
            >
              {t('puzzles.hint')}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={resetPuzzle}
            >
              {t('puzzles.reset')}
            </button>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-full"
            onClick={nextPuzzle}
          >
            {t('puzzles.next')}
          </button>
        </section>

        <section className="panel">
          <header className="panel-header">
            <h2 className="panel-title">
              {t('puzzles.catalog', {
                solved: progress.solvedIds.length,
                total: OFFLINE_PUZZLES.length,
              })}
            </h2>
          </header>
          <div className="puzzle-list">
            {OFFLINE_PUZZLES.map((item, idx) => {
              const solved = progress.solvedIds.includes(item.id);
              const itemLoc = localizePuzzle(item, locale);
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`puzzle-list-row ${
                    idx === puzzleIdx ? 'is-selected' : ''
                  }`}
                  onClick={() => selectPuzzle(idx)}
                >
                  <span className="puzzle-list-title">
                    {solved ? '✓ ' : ''}
                    {itemLoc.title}
                  </span>
                  <span className="bot-row-elo">{item.rating}</span>
                </button>
              );
            })}
          </div>
        </section>
      </aside>
    </div>
  );
}
