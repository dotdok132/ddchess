import { useId } from 'react';
import type { PieceType, PlayerColor } from '../game/types';
import { useThemeOptional } from '../theme/ThemeContext';
import type { PieceStyleId } from '../theme/themes';

interface PieceIconProps {
  color: PlayerColor;
  type: PieceType;
  className?: string;
  pieceStyle?: PieceStyleId;
}

/* ==========================================================================
   8-Bit Pixel Art (16x16 crispEdges sprites)
   Legend: '.' transparent, '#' outline, 'F' main fill,
           'H' highlight, 'S' shadow, 'A' gold accent, 'C' high-contrast detail
   ========================================================================== */
export const PIXEL_GRIDS: Record<PieceType, readonly string[]> = {
  p: [
    '................',
    '................',
    '................',
    '................',
    '......####......',
    '.....#HHFF#.....',
    '.....#HFFS#.....',
    '.....#FFSS#.....',
    '......####......',
    '.....#AAAA#.....',
    '.....#HFFS#.....',
    '....#HFFFSS#....',
    '....#FFFFSS#....',
    '...#HHHHHHHH#...',
    '...#SSSSSSSS#...',
    '...##########...',
  ],
  r: [
    '................',
    '..###.####.###..',
    '..#H#.#HF#.#S#..',
    '..#H###FF###S#..',
    '..#HHHHHHHHFS#..',
    '...#SSSSSSSS#...',
    '....#HFFFFS#....',
    '....#HFFFFS#....',
    '....#HFFFFS#....',
    '....#HFFFFS#....',
    '....#HFFFSS#....',
    '...#AAAAAAAA#...',
    '..#HFFFFFFFFS#..',
    '.#HHHHHHHHFFFF#.',
    '.#SSSSSSSSSSSS#.',
    '.##############.',
  ],
  n: [
    '................',
    '.......###......',
    '......#HF##.....',
    '....##HFFFF#....',
    '...#HFCFFFFS#...',
    '..#HHFFFFFFAS#..',
    '.#HHFFFFFFFAS#..',
    '.#SSSS##FFFAS#..',
    '..####.#HFFAS#..',
    '.......#HFFFS#..',
    '......#HFFFFS#..',
    '.....#HFFFFSS#..',
    '...#AAAAAAAAA#..',
    '..#HHHHHHHHFF#..',
    '..#SSSSSSSSSS#..',
    '..############..',
  ],
  b: [
    '.......##.......',
    '......#AA#......',
    '.....##HH##.....',
    '....#HFFFFS#....',
    '...#HFFFFC#.....',
    '...#HFFFCFFS#...',
    '...#HFFCFFSS#...',
    '....#HFFFFS#....',
    '.....#FFSS#.....',
    '.....#AAAA#.....',
    '....#HFFFFS#....',
    '...#HFFFFFSS#...',
    '...#SSSSSSSS#...',
    '..#HHHHHHHHFF#..',
    '..#SSSSSSSSSS#..',
    '..############..',
  ],
  q: [
    '.......##.......',
    '.#..#.#AA#.#..#.',
    '#A##A##FF##A##A#',
    '.#H#H#HFFS#F#S#.',
    '..#HFFFFFFFFS#..',
    '..#HFFFFFFFFS#..',
    '...#HFFFFFFS#...',
    '...#AAAAAAAA#...',
    '....#HFFFFS#....',
    '...#HFFFFFSS#...',
    '...#HFFFFFSS#...',
    '..#HFFFFFFFSS#..',
    '..#SSSSSSSSSS#..',
    '.#HHHHHHHHFFFF#.',
    '.#SSSSSSSSSSSS#.',
    '.##############.',
  ],
  k: [
    '......####......',
    '....###AA###....',
    '....#AAAAAA#....',
    '....###AA###....',
    '.....##AA##.....',
    '..###HHHHHH###..',
    '.#HHFFFFFFFFSS#.',
    '.#HFFFFAAFFFFS#.',
    '..#HFFFFFFFFS#..',
    '...#AAAAAAAA#...',
    '...#HFFFFFFS#...',
    '..#HFFFFFFFSS#..',
    '..#SSSSSSSSSS#..',
    '.#HHHHHHHHFFFF#.',
    '.#SSSSSSSSSSSS#.',
    '.##############.',
  ],
};

function renderPixelPiece(
  type: PieceType,
  color: PlayerColor,
  className?: string
) {
  const palette: Record<string, string> =
    color === 'w'
      ? {
          '#': '#181412',
          F: '#f6f1e6',
          H: '#ffffff',
          S: '#c7bda6',
          A: '#e0a038',
          C: '#181412',
        }
      : {
          '#': '#0b0a0e',
          F: '#2f2b38',
          H: '#9a91b0',
          S: '#1b1822',
          A: '#f2b84b',
          C: '#f5efe6',
        };

  const grid = PIXEL_GRIDS[type];
  const rects = [];

  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const fill = palette[ch];
      if (fill) {
        rects.push(
          <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />
        );
      }
    }
  }

  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {rects}
    </svg>
  );
}

/* ==========================================================================
   Dota 2 Radiant vs Dire Pieces
   ========================================================================== */
function renderDota2Piece(
  type: PieceType,
  color: PlayerColor,
  gradId: string,
  className?: string
) {
  const isRadiant = color === 'w';
  const bodyA = isRadiant ? '#faf6e8' : '#3b2b32';
  const bodyB = isRadiant ? '#cbc3a7' : '#1a1216';
  const stroke = isRadiant ? '#1a2e1f' : '#0d0709';
  const accent = isRadiant ? '#2fc862' : '#f04538';
  const trim = isRadiant ? '#d9a536' : '#ff9642';

  return (
    <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={bodyA} />
          <stop offset="100%" stopColor={bodyB} />
        </linearGradient>
      </defs>
      <g
        fill={`url(#${gradId})`}
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {type === 'p' && (
          <>
            {/* Compact Radiant / Dire Creep */}
            <path d="M 14,38 L 31,38 L 28.5,33 L 16.5,33 Z" />
            <path d="M 16.5,33 L 19.5,23.5 L 25.5,23.5 L 28.5,33 Z" />
            <path d="M 17.5,24 L 27.5,24" fill="none" stroke={trim} strokeWidth="2" />
            <circle cx="22.5" cy="18.5" r="5" />
            <circle cx="22.5" cy="18.5" r="1.8" fill={accent} stroke="none" />
          </>
        )}

        {type === 'r' && (
          <>
            {/* Radiant / Dire Tier-3 Ancient Tower (3 battlements) */}
            <path d="M 10,39 L 35,39 L 33,34 L 12,34 Z" />
            <path d="M 13.5,34 L 15,17 L 30,17 L 31.5,34 Z" />
            <path d="M 11,17 L 11,9.5 L 16,9.5 L 16,13 L 19.5,13 L 19.5,9.5 L 25.5,9.5 L 25.5,13 L 29,13 L 29,9.5 L 34,9.5 L 34,17 Z" />
            <path d="M 13,17 L 32,17" fill="none" stroke={trim} strokeWidth="1.4" />
            <path d="M 20,21 L 25,21 L 24,31 L 21,31 Z" fill={accent} />
          </>
        )}

        {type === 'n' && (
          <>
            {/* Dragon Knight / Chaos Armored Steed */}
            <path d="M 11,39 L 35,39 L 33.5,34.5 L 12.5,34.5 Z" />
            <path d="M 15,34.5 C 15,26.5 23,26 22,19 L 13,24 C 10,25.5 7.5,23 8.5,19.5 L 13.5,12.5 L 15,7 L 19,10.5 L 22,7.5 L 23.5,11 C 31.5,12.5 35.5,20.5 33.5,34.5 Z" />
            <polygon points="14.5,15.5 18,14.5 16.5,17.2" fill={accent} stroke="none" />
            <path d="M 24.5,12.5 C 29,15.5 31.5,22 30.5,32.5" fill="none" stroke={trim} strokeWidth="1.5" />
            <path d="M 11,21 L 19.5,18.5" fill="none" stroke={trim} strokeWidth="1.3" />
          </>
        )}

        {type === 'b' && (
          <>
            {/* Mystic Support Mitre with Diagonal Slash */}
            <path d="M 11,39 L 34,39 L 31.5,34 L 13.5,34 Z" />
            <path d="M 15,34 L 17.5,27 L 27.5,27 L 30,34 Z" />
            <path d="M 17.5,27 C 13.5,22.5 14.5,14 22.5,9.5 C 26,11.5 28.5,14.5 29.5,18 L 24.5,19.5 L 29.8,20.8 C 29.8,23.5 28.8,25.5 27.5,27 Z" />
            <circle cx="22.5" cy="7" r="2.4" fill={accent} />
            <path d="M 20.5,21.5 L 28.5,14.5" fill="none" stroke={accent} strokeWidth="2.1" />
            <path d="M 16.5,27 L 28.5,27" fill="none" stroke={trim} strokeWidth="1.5" />
          </>
        )}

        {type === 'q' && (
          <>
            {/* 5-Pointed Arcana Crown Queen */}
            <path d="M 10,39 L 35,39 L 33,34.5 L 12,34.5 Z" />
            <path d="M 12,34.5 L 7.5,14 L 15,22.5 L 15,10.5 L 20,21.5 L 22.5,9.5 L 25,21.5 L 30,10.5 L 30,22.5 L 37.5,14 L 33,34.5 Z" />
            <circle cx="7.5" cy="12.5" r="2" fill={trim} />
            <circle cx="15" cy="9.5" r="2" fill={trim} />
            <circle cx="22.5" cy="8" r="2.4" fill={accent} />
            <circle cx="30" cy="9.5" r="2" fill={trim} />
            <circle cx="37.5" cy="12.5" r="2" fill={trim} />
            <path d="M 12.5,30.5 L 32.5,30.5" fill="none" stroke={trim} strokeWidth="1.4" />
            <polygon points="22.5,23.5 25.5,26.8 22.5,30 19.5,26.8" fill={accent} />
          </>
        )}

        {type === 'k' && (
          <>
            {/* Radiant / Dire Ancient Throne with Bold Cross */}
            <path
              d="M 20.7,4 L 24.3,4 L 24.3,7.2 L 27.5,7.2 L 27.5,10.4 L 24.3,10.4 L 24.3,13.5 L 20.7,13.5 L 20.7,10.4 L 17.5,10.4 L 17.5,7.2 L 20.7,7.2 Z"
              fill={trim}
              stroke={stroke}
              strokeWidth="1.4"
            />
            <path d="M 11,39 L 34,39 L 32.5,32 C 38,29 39.5,21 35,17 C 31,13.5 25.5,15 22.5,19.5 C 19.5,15 14,13.5 10,17 C 5.5,21 7,29 12.5,32 Z" />
            <polygon points="22.5,18.5 26.5,24.5 22.5,30.5 18.5,24.5" fill={accent} />
            <path d="M 12,32.5 L 33,32.5 M 11.5,35.8 L 33.5,35.8" fill="none" stroke={trim} strokeWidth="1.4" />
          </>
        )}
      </g>
    </svg>
  );
}

/* ==========================================================================
   Anime Chibi Pieces (glossy eyes inside unmistakable chess silhouettes)
   ========================================================================== */
function ChibiEyes({
  y,
  eyeColor,
  blushColor,
  compact = false,
}: {
  y: number;
  eyeColor: string;
  blushColor: string;
  compact?: boolean;
}) {
  const leftEyeX = compact ? 19.2 : 18.2;
  const rightEyeX = compact ? 25.8 : 26.8;
  const leftBlushX = compact ? 16.8 : 15.5;
  const rightBlushX = compact ? 28.2 : 29.5;
  const rx = compact ? 1.8 : 2.2;
  const ry = compact ? 2.2 : 2.7;

  return (
    <g stroke="none">
      <ellipse cx={leftBlushX} cy={y + 3} rx="2.2" ry="1.2" fill={blushColor} opacity="0.7" />
      <ellipse cx={rightBlushX} cy={y + 3} rx="2.2" ry="1.2" fill={blushColor} opacity="0.7" />
      <ellipse cx={leftEyeX} cy={y} rx={rx} ry={ry} fill={eyeColor} />
      <ellipse cx={rightEyeX} cy={y} rx={rx} ry={ry} fill={eyeColor} />
      <circle cx={leftEyeX - 0.6} cy={y - 0.9} r="0.85" fill="#ffffff" />
      <circle cx={rightEyeX - 0.6} cy={y - 0.9} r="0.85" fill="#ffffff" />
      <path
        d={`M 21,${y + 2.5} Q 22.5,${y + 3.9} 24,${y + 2.5}`}
        fill="none"
        stroke={eyeColor}
        strokeWidth="1.15"
        strokeLinecap="round"
      />
    </g>
  );
}

function renderAnimePiece(
  type: PieceType,
  color: PlayerColor,
  className?: string
) {
  const isLight = color === 'w';
  const fill = isLight ? '#fff6fb' : '#2d2348';
  const accent = isLight ? '#ff6fa3' : '#f2c14e';
  const accentAlt = isLight ? '#ffd15c' : '#a584ff';
  const stroke = isLight ? '#3d1d38' : '#120b24';
  const eyeColor = isLight ? '#3a1a35' : '#fff4fc';
  const blushColor = isLight ? '#ff8fb8' : '#e878ab';

  return (
    <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
      <g
        fill={fill}
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {type === 'p' && (
          <>
            <path d="M 14.5,38 C 14.5,31.5 17.5,28.5 22.5,28.5 C 27.5,28.5 30.5,31.5 30.5,38 Z" />
            <path d="M 17.5,28.5 L 27.5,28.5" fill="none" stroke={accent} strokeWidth="2.4" />
            <circle cx="22.5" cy="21" r="6.5" />
            <ChibiEyes y={21.2} eyeColor={eyeColor} blushColor={blushColor} compact />
          </>
        )}

        {type === 'r' && (
          <>
            <path d="M 11,38 L 34,38 L 32.5,34 L 31.5,16.5 L 13.5,16.5 L 12.5,34 Z" />
            <path
              d="M 11,16.5 L 11,9 L 16,9 L 16,12.5 L 19.5,12.5 L 19.5,9 L 25.5,9 L 25.5,12.5 L 29,12.5 L 29,9 L 34,9 L 34,16.5 Z"
              fill={accent}
            />
            <ChibiEyes y={25.5} eyeColor={eyeColor} blushColor={blushColor} />
          </>
        )}

        {type === 'n' && (
          <>
            <path d="M 11.5,38 L 34.5,38 L 33,34 L 13,34 Z" />
            {/* Left-facing Chibi Steed Profile */}
            <path d="M 15.5,34 C 15.5,26.5 22.5,25.5 21.5,19.5 L 13,23.5 C 9.5,24.5 7.5,22 8.5,18.5 C 9.5,15.5 13.5,12.5 15.5,10.5 L 16.5,6.5 L 20.5,9.5 C 28.5,10.5 34.5,17.5 33,34 Z" />
            <path d="M 23.5,11 C 29.5,12.5 34.5,19 33,30.5 C 30.5,28 29,21 25,15.5 Z" fill={accent} />
            <ellipse cx="16.5" cy="16.5" rx="2.1" ry="2.5" fill={eyeColor} stroke="none" />
            <circle cx="15.8" cy="15.6" r="0.85" fill="#ffffff" stroke="none" />
            <ellipse cx="13.5" cy="19.8" rx="2" ry="1.1" fill={blushColor} stroke="none" opacity="0.75" />
          </>
        )}

        {type === 'b' && (
          <>
            <path d="M 12,38 L 33,38 L 30.5,33.5 L 14.5,33.5 Z" />
            <path d="M 15.5,33.5 L 17.5,27.5 C 13.5,23 14.5,14 22.5,9.5 C 30.5,14 31.5,23 27.5,27.5 L 29.5,33.5 Z" />
            <circle cx="22.5" cy="7" r="2.4" fill={accent} />
            <path d="M 20.5,19.5 L 28,13.5" fill="none" stroke={accent} strokeWidth="2.3" />
            <path d="M 16.5,28 L 28.5,28" fill="none" stroke={accentAlt} strokeWidth="2" />
            <ChibiEyes y={23.2} eyeColor={eyeColor} blushColor={blushColor} compact />
          </>
        )}

        {type === 'q' && (
          <>
            <path d="M 10.5,38 L 34.5,38 L 32.5,33.5 L 12.5,33.5 Z" />
            <path d="M 12.5,33.5 L 13.5,21 L 31.5,21 L 32.5,33.5 Z" />
            <path
              d="M 12,21.5 L 7.5,12.5 L 15,17.5 L 15.5,9.5 L 20,16.5 L 22.5,8.5 L 25,16.5 L 29.5,9.5 L 30,17.5 L 37.5,12.5 L 33,21.5 Z"
              fill={accent}
            />
            <circle cx="7.5" cy="11.5" r="1.8" fill={accentAlt} />
            <circle cx="15.5" cy="8.8" r="1.8" fill={accentAlt} />
            <circle cx="22.5" cy="7.2" r="2.1" fill={accentAlt} />
            <circle cx="29.5" cy="8.8" r="1.8" fill={accentAlt} />
            <circle cx="37.5" cy="11.5" r="1.8" fill={accentAlt} />
            <ChibiEyes y={26.8} eyeColor={eyeColor} blushColor={blushColor} />
          </>
        )}

        {type === 'k' && (
          <>
            <path
              d="M 20.7,3.5 L 24.3,3.5 L 24.3,6.7 L 27.5,6.7 L 27.5,9.9 L 24.3,9.9 L 24.3,13 L 20.7,13 L 20.7,9.9 L 17.5,9.9 L 17.5,6.7 L 20.7,6.7 Z"
              fill={accent}
            />
            <path d="M 11,38 L 34,38 L 32.5,32 C 37.5,29 38.5,21.5 34.5,17.5 C 31,14 25.5,15.5 22.5,19 C 19.5,15.5 14,14 10.5,17.5 C 6.5,21.5 7.5,29 12.5,32 Z" />
            <path d="M 12,32.5 L 33,32.5" fill="none" stroke={accentAlt} strokeWidth="2.2" />
            <ChibiEyes y={24.5} eyeColor={eyeColor} blushColor={blushColor} />
          </>
        )}
      </g>
    </svg>
  );
}

/* ==========================================================================
   Cyberpunk Neon Hologram Pieces
   ========================================================================== */
function renderNeonPiece(
  type: PieceType,
  color: PlayerColor,
  className?: string
) {
  const isCyan = color === 'w';
  const fill = isCyan ? '#e6fcff' : '#1e0e26';
  const stroke = isCyan ? '#0b354a' : '#ff3ec8';
  const glow = isCyan ? '#00bfe6' : '#ff6ad8';
  const core = isCyan ? '#007ca8' : '#ffd1f3';

  return (
    <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
      <g
        fill={fill}
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {type === 'p' && (
          <>
            <path d="M 14,38 L 31,38 L 28.5,33 L 16.5,33 Z" />
            <path d="M 16.5,33 L 19.5,23.5 L 25.5,23.5 L 28.5,33 Z" />
            <path d="M 17.5,24 L 27.5,24" fill="none" stroke={glow} strokeWidth="1.6" />
            <circle cx="22.5" cy="18.5" r="5" />
            <circle cx="22.5" cy="18.5" r="1.7" fill={core} stroke="none" />
          </>
        )}
        {type === 'r' && (
          <>
            <polygon points="10,38 35,38 32,32 30,16 34,16 34,9 28,9 28,12 25,12 25,9 20,9 20,12 17,12 17,9 11,9 11,16 15,16 13,32" />
            <polyline points="17,32 18,20 27,20 28,32" fill="none" stroke={core} strokeWidth="1.4" />
          </>
        )}
        {type === 'n' && (
          <>
            <polygon points="11,38 35,38 33.5,33.5 12.5,33.5" />
            <polygon points="15,33.5 20,21 12,24 8,20 14,12 15.5,7 19.5,10 25,9 32,16 33.5,33.5" />
            <polygon points="14.5,15.5 18.5,14.5 16.5,17.2" fill={core} stroke="none" />
            <polyline points="24,12 29.5,20 29,31" fill="none" stroke={glow} strokeWidth="1.4" />
          </>
        )}
        {type === 'b' && (
          <>
            <polygon points="11,38 34,38 31.5,33.5 13.5,33.5" />
            <path d="M 15,33.5 L 17.5,27 C 13.5,22.5 14.5,14 22.5,9.5 C 26,11.5 28.5,14.5 29.5,18 L 24.5,19.5 L 29.8,20.8 C 29.8,23.5 28.8,25.5 27.5,27 L 30,33.5 Z" />
            <circle cx="22.5" cy="7" r="2.3" fill={glow} />
            <path d="M 20.5,21 L 28.5,14.5" fill="none" stroke={core} strokeWidth="2" />
            <path d="M 16.5,27 L 28.5,27" fill="none" stroke={glow} strokeWidth="1.5" />
          </>
        )}
        {type === 'q' && (
          <>
            <polygon points="10,38 35,38 33,34 12,34" />
            <polygon points="12,34 7.5,13.5 15,22 15,10 20,21 22.5,8.5 25,21 30,10 30,22 37.5,13.5 33,34" />
            <circle cx="7.5" cy="12" r="1.9" fill={glow} />
            <circle cx="15" cy="9" r="1.9" fill={glow} />
            <circle cx="22.5" cy="7.5" r="2.2" fill={glow} />
            <circle cx="30" cy="9" r="1.9" fill={glow} />
            <circle cx="37.5" cy="12" r="1.9" fill={glow} />
            <polygon points="22.5,23 25.5,26.5 22.5,30 19.5,26.5" fill="none" stroke={core} strokeWidth="1.4" />
          </>
        )}
        {type === 'k' && (
          <>
            <path
              d="M 20.7,4 L 24.3,4 L 24.3,7.2 L 27.5,7.2 L 27.5,10.4 L 24.3,10.4 L 24.3,13.5 L 20.7,13.5 L 20.7,10.4 L 17.5,10.4 L 17.5,7.2 L 20.7,7.2 Z"
              fill={fill}
              stroke={stroke}
            />
            <path
              d="M 22.5,5.5 L 22.5,12 M 19.2,8.8 L 25.8,8.8"
              fill="none"
              stroke={core}
              strokeWidth="1.2"
            />
            <path d="M 11,38 L 34,38 L 32.5,31 L 37.5,21 L 32,15 L 22.5,19 L 13,15 L 7.5,21 L 12.5,31 Z" />
            <path d="M 12.5,31.5 L 32.5,31.5 M 14,34.8 L 31,34.8" fill="none" stroke={glow} strokeWidth="1.4" />
            <polygon points="22.5,20 26,24.5 22.5,29 19,24.5" fill="none" stroke={core} strokeWidth="1.4" />
          </>
        )}
      </g>
    </svg>
  );
}

/* ==========================================================================
   Bauhaus Minimalist Flat Pieces
   ========================================================================== */
function renderMinimalPiece(
  type: PieceType,
  color: PlayerColor,
  className?: string
) {
  const isLight = color === 'w';
  const main = isLight ? '#f4f0e6' : '#2d2a28';
  const shade = isLight ? '#d8d0be' : '#57514d';
  const stroke = isLight ? '#23201c' : '#11100f';
  const detail = isLight ? '#1e1b18' : '#ece5d8';

  return (
    <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
      <g
        fill={main}
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {type === 'p' && (
          <>
            <rect x="13.5" y="34" width="18" height="4.5" rx="2" fill={shade} />
            <path d="M 16.5,34 L 20,23 L 25,23 L 28.5,34 Z" />
            <circle cx="22.5" cy="18" r="5" />
          </>
        )}
        {type === 'r' && (
          <>
            <rect x="11" y="34" width="23" height="4.5" rx="1" fill={shade} />
            <rect x="14.5" y="17" width="16" height="17" />
            <path d="M 12,17 L 12,10 L 17,10 L 17,13 L 20.5,13 L 20.5,10 L 24.5,10 L 24.5,13 L 28,13 L 28,10 L 33,10 L 33,17 Z" />
            <path d="M 13,17 L 32,17" fill="none" stroke={detail} strokeWidth="1.4" />
          </>
        )}
        {type === 'n' && (
          <>
            <rect x="11" y="34" width="23" height="4.5" rx="1" fill={shade} />
            <path d="M 15,34 C 15,24 22,23 22,18 L 10,23 L 10,17 L 16,12 L 16.5,7 L 20.5,10 L 25,10 C 31,13 34,20 32,34 Z" />
            <circle cx="16.5" cy="15" r="1.4" fill={detail} stroke="none" />
            <path d="M 24.5,13 C 28.5,16 30.5,22 29.5,32" fill="none" stroke={detail} strokeWidth="1.4" />
          </>
        )}
        {type === 'b' && (
          <>
            <rect x="12" y="34" width="21" height="4.5" rx="2" fill={shade} />
            <path d="M 16,34 L 18,27.5 C 14.5,23 15.5,14 22.5,10 C 26,12 28.5,14.5 29.5,17.5 L 24.5,19.5 L 29.5,20.5 C 29.5,23.5 28.5,25.5 27,27.5 L 29,34 Z" />
            <circle cx="22.5" cy="7" r="2.3" fill={shade} />
            <line x1="20" y1="20.5" x2="27.5" y2="14" stroke={detail} strokeWidth="2" />
            <line x1="16.5" y1="27.5" x2="28.5" y2="27.5" stroke={detail} strokeWidth="1.4" />
          </>
        )}
        {type === 'q' && (
          <>
            <rect x="11" y="34" width="23" height="4.5" rx="1.5" fill={shade} />
            <polygon points="13.5,34 7.5,14 15,22.5 15,10.5 20,21.5 22.5,9 25,21.5 30,10.5 30,22.5 37.5,14 31.5,34" />
            <circle cx="7.5" cy="13" r="1.8" fill={shade} />
            <circle cx="15" cy="9.5" r="1.8" fill={shade} />
            <circle cx="22.5" cy="8" r="2.1" fill={shade} />
            <circle cx="30" cy="9.5" r="1.8" fill={shade} />
            <circle cx="37.5" cy="13" r="1.8" fill={shade} />
            <line x1="14" y1="30.5" x2="31" y2="30.5" stroke={detail} strokeWidth="1.4" />
          </>
        )}
        {type === 'k' && (
          <>
            <path
              d="M 20.7,4.5 L 24.3,4.5 L 24.3,7.5 L 27.3,7.5 L 27.3,10.5 L 24.3,10.5 L 24.3,13.5 L 20.7,13.5 L 20.7,10.5 L 17.7,10.5 L 17.7,7.5 L 20.7,7.5 Z"
              fill={main}
              stroke={stroke}
            />
            {!isLight && (
              <path
                d="M 22.5,5.8 L 22.5,12.2 M 19.3,9 L 25.7,9"
                fill="none"
                stroke={detail}
                strokeWidth="1.2"
              />
            )}
            <rect x="11" y="34" width="23" height="4.5" rx="1.5" fill={shade} />
            <path d="M 13.5,34 L 9.5,21 C 9.5,14.5 18,14.5 22.5,19.5 C 27,14.5 35.5,14.5 35.5,21 L 31.5,34 Z" />
            <line x1="13" y1="30.5" x2="32" y2="30.5" stroke={detail} strokeWidth="1.4" />
          </>
        )}
      </g>
    </svg>
  );
}

/* ==========================================================================
   Carved Wood / Classic Staunton / Medieval Forged Pieces
   ========================================================================== */
function renderStauntonVariant(
  type: PieceType,
  color: PlayerColor,
  variant: 'classic' | 'wood' | 'medieval',
  gradId: string,
  className?: string
) {
  const isLight = color === 'w';

  let fill = isLight ? '#f8f5ef' : '#262421';
  let stroke = isLight ? '#1f1d1a' : '#121110';
  let detail = isLight ? '#1f1d1a' : '#e6e1d8';
  let gradStart = fill;
  let gradEnd = fill;

  if (variant === 'wood') {
    gradStart = isLight ? '#fbe5b9' : '#85452a';
    gradEnd = isLight ? '#ce9949' : '#36160c';
    fill = `url(#${gradId})`;
    stroke = isLight ? '#4f3210' : '#1b0904';
    detail = isLight ? '#6f4818' : '#e6bc7c';
  } else if (variant === 'medieval') {
    gradStart = isLight ? '#eef2f7' : '#4a4e5a';
    gradEnd = isLight ? '#9da8ba' : '#1c1e24';
    fill = `url(#${gradId})`;
    stroke = isLight ? '#1d242e' : '#090a0d';
    detail = isLight ? '#c89634' : '#d67e46';
  }

  return (
    <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
      {variant !== 'classic' && (
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={gradStart} />
            <stop offset="100%" stopColor={gradEnd} />
          </linearGradient>
        </defs>
      )}

      {type === 'p' && (
        <g>
          <path
            d="M 22.5,9 C 19.5,9 17.5,11.2 17.5,14 C 17.5,15.7 18.4,17.2 19.8,18.1 C 16.9,19.5 15,22.3 15,25.5 C 15,27.5 15.9,29.3 17.3,30.5 L 13,37.5 L 32,37.5 L 27.7,30.5 C 29.1,29.3 30,27.5 30,25.5 C 30,22.3 28.1,19.5 25.2,18.1 C 26.6,17.2 27.5,15.7 27.5,14 C 27.5,11.2 25.5,9 22.5,9 z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {variant !== 'classic' && (
            <path d="M 17.5,30.5 L 27.5,30.5" fill="none" stroke={detail} strokeWidth="1.3" />
          )}
          {variant === 'medieval' && (
            <path d="M 18.5,19 L 26.5,19" fill="none" stroke={detail} strokeWidth="1.3" />
          )}
        </g>
      )}

      {type === 'r' && (
        <g
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M 9,39 L 36,39 L 36,36 L 9,36 L 9,39 z" />
          <path d="M 12,36 L 12,32 L 33,32 L 33,36 L 12,36 z" />
          <path d="M 11,14 L 11,9 L 15,9 L 15,11 L 20,11 L 20,9 L 25,9 L 25,11 L 30,11 L 30,9 L 34,9 L 34,14" />
          <path d="M 34,14 L 31,17 L 14,17 L 11,14" />
          <path d="M 31,17 L 31,29.5 L 14,29.5 L 14,17" />
          <path d="M 31,29.5 L 32.5,32 L 12.5,32 L 14,29.5" />
          <path d="M 11,14 L 34,14" fill="none" stroke={detail} strokeWidth="1.2" />
          {variant === 'medieval' && (
            <path d="M 22.5,20 L 22.5,27 M 19.5,22.5 L 25.5,22.5" fill="none" stroke={detail} strokeWidth="1.4" />
          )}
        </g>
      )}

      {type === 'n' && (
        <g
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18" />
          <path d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10" />
          <circle cx="15" cy="15.5" r="1.1" fill={detail} stroke="none" />
          <path
            d="M 24.55,10.4 L 24.1,11.85 L 24.6,12 C 27.75,13 30.25,14.49 32.5,18.75 C 34.75,23.01 35.75,29.06 35.25,39 L 35.2,39.5"
            fill="none"
            stroke={detail}
            strokeWidth="1.2"
          />
          {variant === 'medieval' && (
            <path d="M 10,22 L 19,20 M 14,11 L 21,15" fill="none" stroke={detail} strokeWidth="1.4" />
          )}
        </g>
      )}

      {type === 'b' && (
        <g
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M 9,36 C 12.39,35.03 19.11,36.43 22.5,34 C 25.89,36.43 32.61,35.03 36,36 C 36,36 37.65,36.54 39,38 C 38.32,38.97 37.35,38.99 36,38.5 C 32.61,37.53 25.89,38.96 22.5,37.5 C 19.11,38.96 12.39,37.53 9,38.5 C 7.646,38.99 6.677,38.97 6,38 C 7.354,36.06 9,36 9,36 z" />
          <path d="M 15,32 C 17.5,34.5 27.5,34.5 30,32 C 30.5,30.5 30,30 30,30 C 30,27.5 27.5,26 27.5,26 C 33,24.5 33.5,14.5 22.5,10.5 C 11.5,14.5 12,24.5 17.5,26 C 17.5,26 15,27.5 15,30 C 15,30 14.5,30.5 15,32 z" />
          <circle cx="22.5" cy="8" r="2.5" />
          <path
            d="M 17.5,26 L 27.5,26 M 15,30 L 30,30 M 22.5,15.5 L 22.5,20.5 M 20,18 L 25,18"
            fill="none"
            stroke={detail}
            strokeWidth="1.35"
          />
        </g>
      )}

      {type === 'q' && (
        <g
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="6" cy="12" r="2.4" fill={variant === 'medieval' ? detail : fill} />
          <circle cx="14" cy="9" r="2.4" fill={variant === 'medieval' ? detail : fill} />
          <circle cx="22.5" cy="8" r="2.4" fill={variant === 'medieval' ? detail : fill} />
          <circle cx="31" cy="9" r="2.4" fill={variant === 'medieval' ? detail : fill} />
          <circle cx="39" cy="12" r="2.4" fill={variant === 'medieval' ? detail : fill} />
          <path d="M 9,26 C 17.5,24.5 30,24.5 36,26 L 38.5,13.5 L 31,25 L 30.7,10.9 L 25.5,24.5 L 22.5,10 L 19.5,24.5 L 14.3,10.9 L 14,25 L 6.5,13.5 L 9,26 z" />
          <path d="M 9,26 C 9,28 10.5,28 11.5,30 C 12.5,31.5 12.5,31 12,33.5 C 10.5,34.5 10.5,36 10.5,36 C 9,37.5 11,38.5 11,38.5 C 17.5,39.5 27.5,39.5 34,38.5 C 34,38.5 35.5,37.5 34,36 C 34,36 34.5,34.5 33,33.5 C 32.5,31 32.5,31.5 33.5,30 C 34.5,28 36,28 36,26 C 27.5,24.5 17.5,24.5 9,26 z" />
          <path
            d="M 11.5,30 C 15,29 30,29 33.5,30 M 12,33.5 C 18,32.5 27,32.5 33,33.5"
            fill="none"
            stroke={detail}
            strokeWidth="1.25"
          />
        </g>
      )}

      {type === 'k' && (
        <g
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            d="M 21,4.5 L 24,4.5 L 24,7.2 L 26.8,7.2 L 26.8,9.8 L 24,9.8 L 24,12.5 L 21,12.5 L 21,9.8 L 18.2,9.8 L 18.2,7.2 L 21,7.2 Z"
            fill={variant === 'medieval' ? detail : fill}
            stroke={stroke}
            strokeWidth="1.35"
          />
          {!isLight && variant !== 'medieval' && (
            <path
              d="M 22.5,5.8 L 22.5,11.2 M 19.6,8.5 L 25.4,8.5"
              fill="none"
              stroke={detail}
              strokeWidth="1.15"
            />
          )}
          <path d="M 22.5,25 C 22.5,25 27,17.5 25.5,14.5 C 25.5,14.5 24.5,12 22.5,12 C 20.5,12 19.5,14.5 19.5,14.5 C 18,17.5 22.5,25 22.5,25" />
          <path d="M 11.5,37 C 17,40.5 27,40.5 32.5,37 L 32.5,30 C 32.5,30 41.5,25.5 38.5,19.5 C 34.5,13 25,16 22.5,23.5 L 22.5,27 L 22.5,23.5 C 19,16 9.5,13 6.5,19.5 C 3.5,25.5 11.5,29.5 11.5,29.5 L 11.5,37 z" />
          <path
            d="M 11.5,30 C 17,27 27,27 32.5,30 M 11.5,33.5 C 17,30.5 27,30.5 32.5,33.5 M 11.5,37 C 17,34 27,34 32.5,37"
            fill="none"
            stroke={detail}
            strokeWidth="1.25"
          />
        </g>
      )}
    </svg>
  );
}

/**
 * Multi-theme inline SVG chess piece renderer (8 distinct offline vector sets).
 */
export function PieceIcon({
  color,
  type,
  className,
  pieceStyle: overrideStyle,
}: PieceIconProps) {
  const { pieceStyle: contextStyle } = useThemeOptional();
  const activeStyle = overrideStyle ?? contextStyle;
  const uid = useId();
  const gradId = `ddg-${activeStyle}-${color}-${uid.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  if (activeStyle === 'pixel') {
    return renderPixelPiece(type, color, className);
  }
  if (activeStyle === 'dota2') {
    return renderDota2Piece(type, color, gradId, className);
  }
  if (activeStyle === 'anime') {
    return renderAnimePiece(type, color, className);
  }
  if (activeStyle === 'neon') {
    return renderNeonPiece(type, color, className);
  }
  if (activeStyle === 'minimal') {
    return renderMinimalPiece(type, color, className);
  }
  return renderStauntonVariant(type, color, activeStyle, gradId, className);
}
