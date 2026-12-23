import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Chess, type Square } from 'chess.js';
import type { MoveRecord, PieceType, PlayerColor } from '../game/types';
import {
  computeBoardTransition,
  squareToGridPos,
  type BoardTransitionAnim,
} from './boardAnimation';
import {
  ANNOTATION_COLORS,
  computeArrowGeometry,
  pickAnnotationColor,
  togglePlanArrow,
  togglePlanHighlight,
  type AnnotationColor,
  type PlanArrow,
  type PlanHighlight,
} from './boardAnnotations';
import { PieceIcon } from './ChessPieces';

interface ChessBoardProps {
  fen: string;
  viewIndex: number;
  orientation: PlayerColor;
  controllableColor: PlayerColor | 'both';
  canInteract: boolean;
  isViewingHistory: boolean;
  lastMove: MoveRecord | null;
  kingSquareInCheck: Square | null;
  hintSquare?: Square | null;
  moveBadge?: {
    square: Square;
    symbol: string;
    color: string;
    title?: string;
  } | null;
  bestMoveArrow?: { from: Square; to: Square } | null;
  onMove: (from: Square, to: Square) => boolean;
  onJumpToLive: () => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

interface DragState {
  from: Square;
  piece: { color: PlayerColor; type: PieceType };
  clientX: number;
  clientY: number;
  startX: number;
  startY: number;
  moved: boolean;
  wasAlreadySelected: boolean;
  hoverSquare: Square | null;
}

function renderHighlightRing(
  square: Square,
  orientation: PlayerColor,
  hex: string,
  opacity: number,
  key?: string
) {
  const pos = squareToGridPos(square, orientation);
  return (
    <circle
      key={key}
      cx={(pos.col + 0.5) * 100}
      cy={(pos.row + 0.5) * 100}
      r={43}
      fill="none"
      stroke={hex}
      strokeWidth="7.5"
      opacity={opacity}
    />
  );
}

function renderArrowShape(
  from: Square,
  to: Square,
  orientation: PlayerColor,
  hex: string,
  opacity: number,
  key?: string
) {
  const geom = computeArrowGeometry(from, to, orientation);
  if (!geom) return null;
  return (
    <g key={key} opacity={opacity}>
      <circle cx={geom.startX} cy={geom.startY} r={9} fill={hex} />
      <path
        d={geom.shaftPath}
        fill="none"
        stroke={hex}
        strokeWidth={18}
        strokeLinejoin="round"
        strokeLinecap="butt"
      />
      <polygon points={geom.headPoints} fill={hex} />
    </g>
  );
}

export function ChessBoard({
  fen,
  viewIndex,
  orientation,
  controllableColor,
  canInteract,
  isViewingHistory,
  lastMove,
  kingSquareInCheck,
  hintSquare = null,
  moveBadge = null,
  bestMoveArrow = null,
  onMove,
  onJumpToLive,
}: ChessBoardProps) {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [planArrows, setPlanArrows] = useState<PlanArrow[]>([]);
  const [planHighlights, setPlanHighlights] = useState<PlanHighlight[]>([]);
  const [arrowDraw, setArrowDraw] = useState<{
    from: Square;
    hoverSquare: Square | null;
    color: AnnotationColor;
  } | null>(null);
  const [activeAnim, setActiveAnim] = useState<BoardTransitionAnim | null>(
    null
  );

  const boardRef = useRef<HTMLDivElement | null>(null);
  const skipAnimationMoveRef = useRef<string | null>(null);
  const animIdRef = useRef<number>(0);
  const animPieceRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const capturedGhostRef = useRef<HTMLDivElement | null>(null);
  const prevSnapshotRef = useRef({
    fen,
    viewIndex,
    lastMove,
    orientation,
  });

  // Clear selection whenever position or interaction capability changes
  useEffect(() => {
    setSelectedSquare(null);
    setDragState(null);
  }, [fen, canInteract]);

  // Clear user planning arrows and square highlights whenever position changes
  useEffect(() => {
    setPlanArrows([]);
    setPlanHighlights([]);
    setArrowDraw(null);
  }, [fen]);

  // Detect 1-ply board transitions synchronously before paint to avoid teleport flicker
  useLayoutEffect(() => {
    const prev = prevSnapshotRef.current;
    prevSnapshotRef.current = { fen, viewIndex, lastMove, orientation };

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prev.orientation !== orientation || reducedMotion) {
      skipAnimationMoveRef.current = null;
      setActiveAnim(null);
      return;
    }

    const transition = computeBoardTransition({
      prevFen: prev.fen,
      prevViewIndex: prev.viewIndex,
      prevLastMove: prev.lastMove,
      nextFen: fen,
      nextViewIndex: viewIndex,
      nextLastMove: lastMove,
      skipMoveUci: skipAnimationMoveRef.current,
      id: ++animIdRef.current,
    });
    skipAnimationMoveRef.current = null;

    if (transition) {
      setActiveAnim(transition);
    } else if (prev.fen !== fen) {
      setActiveAnim(null);
    }
  }, [fen, viewIndex, lastMove, orientation]);

  // Run Web Animations API transitions on the overlay pieces
  useLayoutEffect(() => {
    if (!activeAnim) return;

    let cancelled = false;
    const animations: Animation[] = [];

    for (const pieceAnim of activeAnim.pieces) {
      const el = animPieceRefs.current.get(pieceAnim.key);
      if (!el || typeof el.animate !== 'function') continue;

      const fromPos = squareToGridPos(pieceAnim.from, orientation);
      const toPos = squareToGridPos(pieceAnim.to, orientation);

      const anim = el.animate(
        [
          {
            transform: `translate3d(${fromPos.col * 100}%, ${fromPos.row * 100}%, 0) scale(1.05)`,
          },
          {
            transform: `translate3d(${toPos.col * 100}%, ${toPos.row * 100}%, 0) scale(1)`,
          },
        ],
        {
          duration: 190,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards',
        }
      );
      animations.push(anim);
    }

    if (activeAnim.capturedGhost && capturedGhostRef.current) {
      const ghostEl = capturedGhostRef.current;
      if (typeof ghostEl.animate === 'function') {
        const pos = squareToGridPos(
          activeAnim.capturedGhost.square,
          orientation
        );
        const anim = ghostEl.animate(
          [
            {
              transform: `translate3d(${pos.col * 100}%, ${pos.row * 100}%, 0) scale(1)`,
              opacity: 0.92,
            },
            {
              transform: `translate3d(${pos.col * 100}%, ${pos.row * 100}%, 0) scale(0.72)`,
              opacity: 0,
            },
          ],
          {
            duration: 165,
            easing: 'ease-out',
            fill: 'forwards',
          }
        );
        animations.push(anim);
      }
    }

    const currentAnimId = activeAnim.id;
    const finishAll = () => {
      if (cancelled) return;
      setActiveAnim((curr) => (curr?.id === currentAnimId ? null : curr));
    };

    const fallbackTimer = setTimeout(finishAll, 230);
    if (animations.length > 0) {
      Promise.all(animations.map((a) => a.finished.catch(() => undefined))).then(
        finishAll
      );
    } else {
      finishAll();
    }

    return () => {
      cancelled = true;
      clearTimeout(fallbackTimer);
      for (const anim of animations) {
        anim.cancel();
      }
    };
  }, [activeAnim, orientation]);

  const chess = useMemo(() => new Chess(fen), [fen]);
  const boardMatrix = useMemo(() => chess.board(), [chess]);

  const legalTargets = useMemo(() => {
    const map = new Map<Square, { isCapture: boolean }>();
    if (!selectedSquare || !canInteract) return map;
    const moves = chess.moves({ square: selectedSquare, verbose: true });
    for (const move of moves) {
      map.set(move.to, { isCapture: Boolean(move.captured) });
    }
    return map;
  }, [chess, selectedSquare, canInteract]);

  const hiddenAnimatingTargets = useMemo(() => {
    const set = new Set<Square>();
    if (!activeAnim) return set;
    for (const piece of activeAnim.pieces) {
      set.add(piece.to);
    }
    return set;
  }, [activeAnim]);

  const orderedSquares = useMemo(() => {
    const ranks = orientation === 'w' ? RANKS : [...RANKS].reverse();
    const files = orientation === 'w' ? FILES : [...FILES].reverse();
    const list: Array<{
      square: Square;
      rank: string;
      file: string;
      isDark: boolean;
      showRankLabel: boolean;
      showFileLabel: boolean;
      piece: { color: PlayerColor; type: PieceType } | null;
    }> = [];

    for (let rIdx = 0; rIdx < 8; rIdx++) {
      for (let fIdx = 0; fIdx < 8; fIdx++) {
        const rank = ranks[rIdx];
        const file = files[fIdx];
        const square = `${file}${rank}` as Square;

        const boardRow = 8 - Number(rank);
        const boardCol = FILES.indexOf(file);
        const cell = boardMatrix[boardRow][boardCol];
        const isDark = (boardRow + boardCol) % 2 === 1;

        list.push({
          square,
          rank,
          file,
          isDark,
          showRankLabel: fIdx === 0,
          showFileLabel: rIdx === 7,
          piece: cell ? { color: cell.color, type: cell.type } : null,
        });
      }
    }

    return list;
  }, [boardMatrix, orientation]);

  const getSquareFromCoords = useCallback(
    (clientX: number, clientY: number): Square | null => {
      const el = boardRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null;
      }
      const col = Math.min(
        7,
        Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * 8))
      );
      const row = Math.min(
        7,
        Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * 8))
      );

      const file = orientation === 'w' ? FILES[col] : FILES[7 - col];
      const rank = orientation === 'w' ? RANKS[row] : RANKS[7 - row];
      return `${file}${rank}` as Square;
    },
    [orientation]
  );

  const canControlPieceColor = useCallback(
    (pieceColor: PlayerColor): boolean => {
      if (pieceColor !== chess.turn()) return false;
      return controllableColor === 'both' || pieceColor === controllableColor;
    },
    [chess, controllableColor]
  );

  // Keyboard fallback activation (Enter/Space on focused square)
  const handleKeyboardSquareActivate = useCallback(
    (square: Square) => {
      if (!canInteract) return;
      if (selectedSquare) {
        if (selectedSquare === square) {
          setSelectedSquare(null);
          return;
        }
        if (legalTargets.has(square)) {
          onMove(selectedSquare, square);
          setSelectedSquare(null);
          return;
        }
      }

      const piece = chess.get(square);
      if (piece && canControlPieceColor(piece.color)) {
        setSelectedSquare(square);
      } else {
        setSelectedSquare(null);
      }
    },
    [canInteract, selectedSquare, legalTargets, onMove, chess, canControlPieceColor]
  );

  // Global pointer move / up listeners during active pointer press/drag
  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: PointerEvent) => {
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      const moved = dragState.moved || Math.hypot(dx, dy) > 5;
      const hoverSquare = moved
        ? getSquareFromCoords(e.clientX, e.clientY)
        : dragState.hoverSquare;

      setDragState((prev) =>
        prev
          ? {
              ...prev,
              clientX: e.clientX,
              clientY: e.clientY,
              moved,
              hoverSquare,
            }
          : null
      );
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (dragState.moved) {
        const targetSquare = getSquareFromCoords(e.clientX, e.clientY);
        if (targetSquare && targetSquare !== dragState.from) {
          skipAnimationMoveRef.current = `${dragState.from}${targetSquare}`;
          const movedOk = onMove(dragState.from, targetSquare);
          if (!movedOk) {
            skipAnimationMoveRef.current = null;
          }
          setSelectedSquare(null);
        } else {
          // Dropped back on origin square: keep selected
          setSelectedSquare(dragState.from);
        }
      } else if (dragState.wasAlreadySelected) {
        // Second tap/click on the already-selected piece deselects it
        setSelectedSquare(null);
      } else {
        // First tap/click without dragging keeps the piece selected for click-to-move
        setSelectedSquare(dragState.from);
      }

      setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [dragState, getSquareFromCoords, onMove]);

  // Global pointer move / up listeners during right-click arrow drawing
  useEffect(() => {
    if (!arrowDraw) return;

    const handlePointerMove = (e: PointerEvent) => {
      const hoverSquare = getSquareFromCoords(e.clientX, e.clientY);
      setArrowDraw((prev) =>
        prev && prev.hoverSquare !== hoverSquare
          ? { ...prev, hoverSquare }
          : prev
      );
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.type === 'pointerup' && e.button !== 2) return;
      if (e.type === 'pointerup') {
        const targetSquare = getSquareFromCoords(e.clientX, e.clientY);
        if (targetSquare) {
          if (targetSquare === arrowDraw.from) {
            setPlanHighlights((prev) =>
              togglePlanHighlight(prev, {
                square: targetSquare,
                color: arrowDraw.color,
              })
            );
          } else {
            setPlanArrows((prev) =>
              togglePlanArrow(prev, {
                from: arrowDraw.from,
                to: targetSquare,
                color: arrowDraw.color,
              })
            );
          }
        }
      }
      setArrowDraw(null);
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('contextmenu', handleContextMenu);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [arrowDraw, getSquareFromCoords]);

  return (
    <div className="board-container">
      <div
        ref={boardRef}
        className={`chess-board ${canInteract ? 'is-interactive' : 'is-locked'}`}
        role="grid"
        aria-label="Шахматная доска"
        onContextMenu={(e) => e.preventDefault()}
      >
        {orderedSquares.map((sq) => {
          const isSelected = selectedSquare === sq.square;
          const isLastMove =
            lastMove?.from === sq.square || lastMove?.to === sq.square;
          const legal = legalTargets.get(sq.square);
          const isCheck = kingSquareInCheck === sq.square;
          const isHint = hintSquare === sq.square;
          const isBeingDragged =
            dragState?.moved && dragState.from === sq.square;
          const isHiddenForAnim = hiddenAnimatingTargets.has(sq.square);
          const isDragOver =
            dragState?.moved &&
            dragState.hoverSquare === sq.square &&
            sq.square !== dragState.from;
          const isDraggablePiece =
            canInteract &&
            sq.piece !== null &&
            canControlPieceColor(sq.piece.color);

          return (
            <button
              key={sq.square}
              type="button"
              className={[
                'square',
                sq.isDark ? 'square-dark' : 'square-light',
                isLastMove ? 'is-last-move' : '',
                isSelected ? 'is-selected' : '',
                isCheck ? 'is-check' : '',
                isHint ? 'is-hint' : '',
                isDragOver ? 'is-drag-over' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-label={`Поле ${sq.square}${
                sq.piece ? `, ${sq.piece.color === 'w' ? 'белая' : 'чёрная'} фигура` : ''
              }`}
              onClick={(e) => {
                // Pointer interactions are handled cleanly in pointerdown/pointerup;
                // keep onClick only for keyboard accessibility (detail === 0).
                if (e.detail !== 0) return;
                handleKeyboardSquareActivate(sq.square);
              }}
              onPointerDown={(e) => {
                // RMB starts planning arrow / square highlight even when locked or bot thinking
                if (e.button === 2) {
                  e.preventDefault();
                  setArrowDraw({
                    from: sq.square,
                    hoverSquare: sq.square,
                    color: pickAnnotationColor(e),
                  });
                  return;
                }

                // LMB / touch clears any planning annotations
                if (planArrows.length > 0) setPlanArrows([]);
                if (planHighlights.length > 0) setPlanHighlights([]);

                if (!canInteract) return;
                if (e.pointerType === 'mouse' && e.button !== 0) return;

                // Click-to-move: if a piece is already selected and this square is a legal target, move!
                if (selectedSquare && legalTargets.has(sq.square)) {
                  onMove(selectedSquare, sq.square);
                  setSelectedSquare(null);
                  return;
                }

                if (isDraggablePiece && sq.piece) {
                  const wasAlreadySelected = selectedSquare === sq.square;
                  setSelectedSquare(sq.square);
                  setDragState({
                    from: sq.square,
                    piece: sq.piece,
                    clientX: e.clientX,
                    clientY: e.clientY,
                    startX: e.clientX,
                    startY: e.clientY,
                    moved: false,
                    wasAlreadySelected,
                    hoverSquare: sq.square,
                  });
                } else {
                  setSelectedSquare(null);
                }
              }}
            >
              {sq.showRankLabel && (
                <span className="coord-label coord-rank">{sq.rank}</span>
              )}
              {sq.showFileLabel && (
                <span className="coord-label coord-file">{sq.file}</span>
              )}

              {sq.piece && !isBeingDragged && !isHiddenForAnim && (
                <PieceIcon
                  color={sq.piece.color}
                  type={sq.piece.type}
                  className={`board-piece ${
                    isDraggablePiece ? 'is-draggable' : ''
                  }`}
                />
              )}

              {legal && !legal.isCapture && <span className="legal-dot" />}
              {legal && legal.isCapture && <span className="legal-ring" />}
              {moveBadge && moveBadge.square === sq.square && (
                <span
                  className="move-grade-badge"
                  style={{ backgroundColor: moveBadge.color }}
                  title={moveBadge.title}
                >
                  {moveBadge.symbol}
                </span>
              )}
            </button>
          );
        })}

        {(bestMoveArrow ||
          planArrows.length > 0 ||
          planHighlights.length > 0 ||
          arrowDraw !== null) && (
          <svg
            viewBox="0 0 800 800"
            className="board-arrow-layer"
            aria-hidden="true"
          >
            {planHighlights.map((hl) =>
              renderHighlightRing(
                hl.square,
                orientation,
                ANNOTATION_COLORS[hl.color],
                0.82,
                `hl-${hl.square}`
              )
            )}

            {arrowDraw &&
              arrowDraw.hoverSquare === arrowDraw.from &&
              renderHighlightRing(
                arrowDraw.from,
                orientation,
                ANNOTATION_COLORS[arrowDraw.color],
                0.45
              )}

            {bestMoveArrow &&
              renderArrowShape(
                bestMoveArrow.from,
                bestMoveArrow.to,
                orientation,
                '#7fa650',
                0.86
              )}

            {planArrows.map((arrow) =>
              renderArrowShape(
                arrow.from,
                arrow.to,
                orientation,
                ANNOTATION_COLORS[arrow.color],
                0.82,
                `arrow-${arrow.from}-${arrow.to}`
              )
            )}

            {arrowDraw &&
              arrowDraw.hoverSquare &&
              arrowDraw.hoverSquare !== arrowDraw.from &&
              renderArrowShape(
                arrowDraw.from,
                arrowDraw.hoverSquare,
                orientation,
                ANNOTATION_COLORS[arrowDraw.color],
                0.55
              )}
          </svg>
        )}

        {activeAnim && (
          <div className="animation-layer" aria-hidden="true">
            {activeAnim.capturedGhost && (
              <div
                key={activeAnim.capturedGhost.key}
                ref={capturedGhostRef}
                className="captured-ghost"
              >
                <PieceIcon
                  color={activeAnim.capturedGhost.color}
                  type={activeAnim.capturedGhost.type}
                  className="board-piece"
                />
              </div>
            )}

            {activeAnim.pieces.map((pieceAnim) => (
              <div
                key={pieceAnim.key}
                ref={(el) => {
                  if (el) {
                    animPieceRefs.current.set(pieceAnim.key, el);
                  } else {
                    animPieceRefs.current.delete(pieceAnim.key);
                  }
                }}
                className="animating-piece"
              >
                <PieceIcon
                  color={pieceAnim.color}
                  type={pieceAnim.type}
                  className="board-piece"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {dragState?.moved && (
        <div
          className="drag-ghost"
          style={{
            transform: `translate3d(${dragState.clientX}px, ${dragState.clientY}px, 0) translate(-50%, -50%)`,
          }}
          aria-hidden="true"
        >
          <PieceIcon
            color={dragState.piece.color}
            type={dragState.piece.type}
            className="drag-ghost-svg"
          />
        </div>
      )}

      {isViewingHistory && (
        <div className="history-banner">
          <span>Просмотр истории партии</span>
          <button
            type="button"
            className="btn btn-primary btn-xs"
            onClick={onJumpToLive}
          >
            К текущему ходу
          </button>
        </div>
      )}
    </div>
  );
}
