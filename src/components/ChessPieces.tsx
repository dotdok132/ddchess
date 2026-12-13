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
           'H' highlight, 'S' shadow, 'A' gold accent
   ========================================================================== */
const PIXEL_GRIDS: Record<PieceType, readonly string[]> = {
  p: [
    '................',
    '......####......',
    '.....#HHFF#.....',
    '....#HFFFFS#....',
    '....#FFFFSS#....',
    '.....#FFSS#.....',
    '......####......',
    '.....#AAAA#.....',
    '.....#FFSS#.....',
    '....#HFFFSS#....',
    '....#FFFFSS#....',
    '...#HFFFFSSS#...',
    '...#SSSSSSSS#...',
    '..#HHHHHHHHFF#..',
    '..#SSSSSSSSSS#..',
    '..############..',
  ],
  r: [
    '..###..##..###..',
    '..#HF##FF##FS#..',
    '..#FFFFFFFFFF#..',
    '..#SSSSSSSSSS#..',
    '...#HFFFFFFS#...',
    '...#FFFFFFFF#...',
    '...#FFFSSFFS#...',
    '...#FFFSSFFS#...',
    '...#FFFFFFFF#...',
    '...#FFFFSSSS#...',
    '...#AAAAASSS#...',
    '..#HFFFFFFFSS#..',
    '..#SSSSSSSSSS#..',
    '.#HHHHHHHHFFFF#.',
    '.#SSSSSSSSSSSS#.',
    '.##############.',
  ],
  n: [
    '......####......',
    '....##HHFF##....',
    '...#HHFFFFFF#...',
    '..#HFF#FFFFFF#..',
    '.#HFFFHFFFFFFS#.',
    '.#SSSSFFFFFSSSS#',
    '..###.####FFSS#.',
    '.....#HFFFFSSS#.',
    '....#HFFFFSSSS#.',
    '....#FFFFFSSSS#.',
    '...#HFFFFFSSSS#.',
    '...#AAAAAASSSS#.',
    '..#HFFFFFFFFSS#.',
    '.#HHHHHHHHFFFF#.',
    '.#SSSSSSSSSSSS#.',
    '.##############.',
  ],
  b: [
    '.......##.......',
    '......#AA#......',
    '.....#HHHH#.....',
    '....#HFFFFS#....',
    '....#FFAAFFS#...',
    '....#FFAAFFS#...',
    '....#FFFSSFS#...',
    '.....#FFSSS#....',
    '.....#AAAAA#....',
    '....#HFFFFSS#...',
    '....#FFFFSSS#...',
    '...#HFFFFSSSS#..',
    '...#SSSSSSSSS#..',
    '..#HHHHHHHHFF#..',
    '..#SSSSSSSSSS#..',
    '..############..',
  ],
  q: [
    '.#...#....#...#.',
    '.#A.##.##.##.A#.',
    '..#H#H#AA#F#S#..',
    '..#HFFFFFFFFS#..',
    '..#FFFFFFFFFF#..',
    '...#FFSSSSSS#...',
    '...#AAAAAAAA#...',
    '....#HFFFFS#....',
    '...#HFFFFFSS#...',
    '...#FFFFFSSS#...',
    '..#HFFFFFFSSS#..',
    '..#SSSSSSSSSS#..',
    '.#HHHHHHHHFFFF#.',
    '.#FFFFFFFFSSSS#.',
    '.#SSSSSSSSSSSS#.',
    '.##############.',
  ],
  k: [
    '......####......',
    '......#AA#......',
    '....##AAAA##....',
    '......#AA#......',
    '...###HHHH###...',
    '..#HFFFFFFFFS#..',
    '..#FFFFAAFFFF#..',
    '...#FFSSSSSS#...',
    '...#AAAAAAAA#...',
    '....#HFFFFS#....',
    '...#HFFFFFSS#...',
    '..#HFFFFFFSSS#..',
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
          F: '#f4efe2',
          H: '#ffffff',
          S: '#c8bea7',
          A: '#d99a36',
        }
      : {
          '#': '#0c0b0e',
          F: '#38343e',
          H: '#655e70',
          S: '#211e26',
          A: '#d99a36',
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
  const bodyA = isRadiant ? '#f7f3e4' : '#32262b';
  const bodyB = isRadiant ? '#c9c2a8' : '#1b1417';
  const stroke = isRadiant ? '#1e3322' : '#10080a';
  const accent = isRadiant ? '#3fd16f' : '#eb463b';
  const trim = isRadiant ? '#e2b548' : '#ff8c42';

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
            {/* Radiant Sprout / Dire Horned Creep */}
            <path d="M 12,38 L 33,38 L 30,31 L 15,31 Z" />
            <path d="M 15,31 C 14,22 17,17 22.5,16 C 28,17 31,22 30,31 Z" />
            {isRadiant ? (
              <path d="M 22.5,16 C 18,12 15,8 19,6 C 21,9 22,12 22.5,15 C 23,12 25,8 28,7 C 29,11 26,14 22.5,16 Z" fill={accent} />
            ) : (
              <>
                <path d="M 16,18 L 12,9 L 19,15 Z" fill={trim} />
                <path d="M 29,18 L 33,9 L 26,15 Z" fill={trim} />
              </>
            )}
            <circle cx="22.5" cy="24" r="3" fill={accent} stroke={stroke} strokeWidth="1.2" />
          </>
        )}

        {type === 'r' && (
          <>
            {/* Radiant / Dire Tier-3 Ancient Tower */}
            <path d="M 10,39 L 35,39 L 33,34 L 12,34 Z" />
            <path d="M 13,34 L 15,17 L 30,17 L 32,34 Z" />
            <path d="M 11,17 L 11,11 L 16,11 L 18,14 L 27,14 L 29,11 L 34,11 L 34,17 Z" />
            <polygon points="22.5,5 26.5,10 22.5,13.5 18.5,10" fill={accent} />
            <path d="M 19,21 L 26,21 L 24.5,31 L 20.5,31 Z" fill={accent} />
          </>
        )}

        {type === 'n' && (
          <>
            {/* Dragon Knight / Chaos Horned Steed */}
            <path d="M 11,39 L 35,39 L 33,34 L 13,34 Z" />
            <path d="M 15,34 C 15,26 22,25 22,18 L 14,22 C 9,24 7,21 9,17 L 15,11 L 13,5 L 20,9 L 27,6 L 26,11 C 33,14 35,23 32,34 Z" />
            <polygon points="15,15 19,14 17,17" fill={accent} stroke="none" />
            <path d="M 24,13 C 28,16 30,22 29,31" fill="none" stroke={trim} strokeWidth="1.4" />
          </>
        )}

        {type === 'b' && (
          <>
            {/* Mystic Support / Aghanim Staff Relic */}
            <path d="M 11,39 L 34,39 L 31,34 L 14,34 Z" />
            <path d="M 15,34 C 15,24 18,19 22.5,16 C 27,19 30,24 30,34 Z" />
            <path d="M 17,17 C 16,11 20,6 22.5,4.5 C 25,6 29,11 28,17" fill={trim} />
            <circle cx="22.5" cy="11.5" r="3.4" fill={accent} />
            <path d="M 19,25 L 26,25 M 22.5,21 L 22.5,30" fill="none" stroke={accent} strokeWidth="1.6" />
          </>
        )}

        {type === 'q' && (
          <>
            {/* Arcana Sovereign Queen */}
            <path d="M 10,39 L 35,39 L 32,34 L 13,34 Z" />
            <path d="M 13,34 L 10,16 L 17,22 L 22.5,9 L 28,22 L 35,16 L 32,34 Z" />
            <polygon points="22.5,5 25,8.5 22.5,11 20,8.5" fill={accent} />
            <polygon points="10,13 12,16 8,16" fill={trim} />
            <polygon points="35,13 37,16 33,16" fill={trim} />
            <polygon points="22.5,22 26,26 22.5,30 19,26" fill={accent} />
          </>
        )}

        {type === 'k' && (
          <>
            {/* Radiant / Dire Ancient Throne */}
            <path d="M 9,39 L 36,39 L 33,33 L 12,33 Z" />
            <path d="M 12,33 L 7,20 L 14,22 L 17,12 L 22.5,6 L 28,12 L 31,22 L 38,20 L 33,33 Z" />
            <polygon points="22.5,12 27.5,21 22.5,29 17.5,21" fill={accent} />
            <path d="M 12,21 L 16,25 M 33,21 L 29,25" fill="none" stroke={trim} strokeWidth="1.5" />
          </>
        )}
      </g>
    </svg>
  );
}

/* ==========================================================================
   Anime Chibi Pieces (glossy eyes, blush cheeks, kawaii silhouettes)
   ========================================================================== */
function ChibiEyes({
  y,
  eyeColor,
  blushColor,
}: {
  y: number;
  eyeColor: string;
  blushColor: string;
}) {
  return (
    <g stroke="none">
      <ellipse cx="15.5" cy={y + 3.2} rx="2.4" ry="1.3" fill={blushColor} opacity="0.7" />
      <ellipse cx="29.5" cy={y + 3.2} rx="2.4" ry="1.3" fill={blushColor} opacity="0.7" />
      <ellipse cx="18.2" cy={y} rx="2.2" ry="2.7" fill={eyeColor} />
      <ellipse cx="26.8" cy={y} rx="2.2" ry="2.7" fill={eyeColor} />
      <circle cx="17.5" cy={y - 1} r="0.9" fill="#ffffff" />
      <circle cx="26.1" cy={y - 1} r="0.9" fill="#ffffff" />
      <path
        d={`M 21,${y + 2.6} Q 22.5,${y + 4.1} 24,${y + 2.6}`}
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
  const fill = isLight ? '#fff5fa' : '#31264c';
  const accent = isLight ? '#ff7ba9' : '#f2c14e';
  const accentAlt = isLight ? '#ffd66b' : '#9b7cf7';
  const stroke = isLight ? '#43203d' : '#150e28';
  const eyeColor = isLight ? '#3a1d35' : '#fff4fc';
  const blushColor = isLight ? '#ff8fb8' : '#e072a4';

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
            <path d="M 13,38 C 13,30 16,27 22.5,27 C 29,27 32,30 32,38 Z" />
            <circle cx="22.5" cy="19" r="9" />
            <path d="M 19,10 Q 22.5,5 26,10" fill={accent} />
            <ChibiEyes y={19} eyeColor={eyeColor} blushColor={blushColor} />
          </>
        )}

        {type === 'r' && (
          <>
            <path d="M 11,38 L 34,38 L 32,16 L 13,16 Z" />
            <path d="M 11,16 L 11,9 L 16,9 L 16,12 L 20.5,12 L 20.5,9 L 24.5,9 L 24.5,12 L 29,12 L 29,9 L 34,9 L 34,16 Z" fill={accent} />
            <ChibiEyes y={25} eyeColor={eyeColor} blushColor={blushColor} />
          </>
        )}

        {type === 'n' && (
          <>
            <path d="M 12,38 L 34,38 L 31,29 L 15,29 Z" />
            {/* Cute Chibi Pony/Neko Knight */}
            <path d="M 15,29 C 13,22 10,20 11,16 C 12,12 16,10 17,6 L 22,10 L 27,6 C 32,11 33,20 31,29 Z" />
            <path d="M 27,13 C 31,15 33,21 31,27" fill={accent} />
            <ellipse cx="19" cy="18" rx="2.3" ry="2.7" fill={eyeColor} stroke="none" />
            <circle cx="18.3" cy="17" r="0.9" fill="#ffffff" stroke="none" />
            <ellipse cx="16.5" cy="21.5" rx="2.2" ry="1.2" fill={blushColor} stroke="none" opacity="0.75" />
          </>
        )}

        {type === 'b' && (
          <>
            <path d="M 13,38 C 13,31 17,28 22.5,28 C 28,28 32,31 32,38 Z" />
            <circle cx="22.5" cy="22" r="7.8" />
            {/* Cute Witch / Mage Hat */}
            <path d="M 11,17 L 34,17 L 26,6 L 17,12 Z" fill={accent} />
            <circle cx="22.5" cy="13.5" r="2" fill={accentAlt} />
            <ChibiEyes y={22.5} eyeColor={eyeColor} blushColor={blushColor} />
          </>
        )}

        {type === 'q' && (
          <>
            <path d="M 12,38 C 12,31 16,28 22.5,28 C 29,28 33,31 33,38 Z" />
            {/* Twin-tails hair accent */}
            <circle cx="12.5" cy="21" r="4" fill={accentAlt} />
            <circle cx="32.5" cy="21" r="4" fill={accentAlt} />
            <circle cx="22.5" cy="21" r="8.2" />
            <path d="M 14,15 L 15,8 L 19.5,12 L 22.5,6 L 25.5,12 L 30,8 L 31,15 Z" fill={accent} />
            <ChibiEyes y={21.5} eyeColor={eyeColor} blushColor={blushColor} />
          </>
        )}

        {type === 'k' && (
          <>
            {/* Fluffy royal cape + crown */}
            <path d="M 10,38 C 10,29 15,27 22.5,27 C 30,27 35,29 35,38 Z" fill={accentAlt} />
            <path d="M 14,38 C 14,32 17,29 22.5,29 C 28,29 31,32 31,38 Z" />
            <circle cx="22.5" cy="21" r="8.2" />
            <path d="M 15,15 L 16,8.5 L 22.5,11 L 29,8.5 L 30,15 Z" fill={accent} />
            <path d="M 22.5,4.5 L 22.5,8.5 M 20.5,6.5 L 24.5,6.5" stroke={stroke} strokeWidth="1.8" />
            <ChibiEyes y={21.5} eyeColor={eyeColor} blushColor={blushColor} />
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
  const fill = isCyan ? 'rgba(9, 25, 36, 0.88)' : 'rgba(34, 10, 28, 0.88)';
  const glow = isCyan ? '#3cf2ff' : '#ff47c2';
  const core = isCyan ? '#cbfbff' : '#ffd1f1';

  return (
    <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
      <g
        fill={fill}
        stroke={glow}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {type === 'p' && (
          <>
            <polygon points="13,38 32,38 28,24 17,24" />
            <polygon points="22.5,9 28,16 22.5,22 17,16" />
            <line x1="17" y1="28" x2="28" y2="28" stroke={core} strokeWidth="1.3" />
          </>
        )}
        {type === 'r' && (
          <>
            <polygon points="10,38 35,38 32,32 30,16 34,16 34,9 28,9 28,12 25,12 25,9 20,9 20,12 17,12 17,9 11,9 11,16 15,16 13,32" />
            <polyline points="17,32 18,20 27,20 28,32" fill="none" stroke={core} strokeWidth="1.2" />
          </>
        )}
        {type === 'n' && (
          <>
            <polygon points="12,38 35,38 33,21 25,9 17,8 15,12 8,19 11,24 19,21 15,32" />
            <polygon points="15,15 19,14 17,17" fill={core} stroke="none" />
            <polyline points="24,13 29,21 28,33" fill="none" stroke={core} strokeWidth="1.2" />
          </>
        )}
        {type === 'b' && (
          <>
            <polygon points="12,38 33,38 28,28 30,17 22.5,8 15,17 17,28" />
            <circle cx="22.5" cy="7" r="2.2" fill={core} />
            <path d="M 22.5,14 L 22.5,23 M 18.5,18.5 L 26.5,18.5" stroke={core} strokeWidth="1.3" />
          </>
        )}
        {type === 'q' && (
          <>
            <polygon points="11,38 34,38 32,27 38,13 30,22 22.5,9 15,22 7,13 13,27" />
            <circle cx="22.5" cy="7" r="2.1" fill={core} />
            <polygon points="22.5,21 26,26 22.5,31 19,26" fill="none" stroke={core} strokeWidth="1.2" />
          </>
        )}
        {type === 'k' && (
          <>
            <polygon points="11,38 34,38 32,29 37,19 29,15 22.5,21 16,15 8,19 13,29" />
            <path d="M 22.5,5 L 22.5,16 M 18,10 L 27,10" stroke={core} strokeWidth="2.1" />
            <line x1="15" y1="32" x2="30" y2="32" stroke={core} strokeWidth="1.3" />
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
  const shade = isLight ? '#d8d0be' : '#4a4542';
  const stroke = isLight ? '#23201c' : '#11100f';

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
            <rect x="12" y="34" width="21" height="4.5" rx="2" fill={shade} />
            <path d="M 16,34 L 20,21 L 25,21 L 29,34 Z" />
            <circle cx="22.5" cy="14" r="5.5" />
          </>
        )}
        {type === 'r' && (
          <>
            <rect x="11" y="34" width="23" height="4.5" rx="1" fill={shade} />
            <rect x="14.5" y="17" width="16" height="17" />
            <path d="M 12,17 L 12,10 L 17,10 L 17,13 L 20.5,13 L 20.5,10 L 24.5,10 L 24.5,13 L 28,13 L 28,10 L 33,10 L 33,17 Z" />
          </>
        )}
        {type === 'n' && (
          <>
            <rect x="11" y="34" width="23" height="4.5" rx="1" fill={shade} />
            <path d="M 15,34 C 15,24 22,23 22,18 L 10,23 L 10,17 L 20,9 L 25,9 C 31,12 34,20 32,34 Z" />
            <circle cx="17.5" cy="14.5" r="1.3" fill={stroke} stroke="none" />
          </>
        )}
        {type === 'b' && (
          <>
            <rect x="12" y="34" width="21" height="4.5" rx="2" fill={shade} />
            <path d="M 16,34 C 15,23 18,14 22.5,10 C 27,14 30,23 29,34 Z" />
            <circle cx="22.5" cy="7.5" r="2.2" fill={shade} />
            <line x1="20" y1="20" x2="25" y2="15" stroke={stroke} strokeWidth="1.6" />
          </>
        )}
        {type === 'q' && (
          <>
            <rect x="11" y="34" width="23" height="4.5" rx="1.5" fill={shade} />
            <polygon points="14,34 9,15 17,22 22.5,11 28,22 36,15 31,34" />
            <circle cx="9" cy="13" r="1.8" fill={shade} />
            <circle cx="22.5" cy="8.5" r="2.1" fill={shade} />
            <circle cx="36" cy="13" r="1.8" fill={shade} />
          </>
        )}
        {type === 'k' && (
          <>
            <rect x="11" y="34" width="23" height="4.5" rx="1.5" fill={shade} />
            <path d="M 14,34 L 10,18 C 14,15 20,17 22.5,21 C 25,17 31,15 35,18 L 31,34 Z" />
            <path d="M 22.5,6 L 22.5,16 M 18.5,10 L 26.5,10" stroke={stroke} strokeWidth="2.2" />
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

      {variant === 'medieval' && type === 'p' ? (
        <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 12,38 L 33,38 L 30,33 L 15,33 Z" />
          <path d="M 14,19 L 31,19 L 29.5,29 L 22.5,34 L 15.5,29 Z" />
          <path d="M 16.5,18 C 16.5,11 28.5,11 28.5,18 Z" />
          <path d="M 22.5,21 L 22.5,31 M 17,24.5 L 28,24.5" stroke={detail} strokeWidth="1.5" />
        </g>
      ) : (
        <>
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
                d="M 22.5,11.63 L 22.5,6"
                fill="none"
                stroke={variant === 'medieval' ? detail : stroke}
                strokeWidth="2.1"
              />
              <path
                d="M 20,8 L 25,8"
                fill="none"
                stroke={variant === 'medieval' ? detail : stroke}
                strokeWidth="2.1"
              />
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
        </>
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
