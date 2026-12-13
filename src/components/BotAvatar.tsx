import type { BotAvatarId } from '../engine/bots';

interface BotAvatarProps {
  avatar: BotAvatarId;
  className?: string;
}

const AVATAR_BG: Record<BotAvatarId, string> = {
  ant: '#5c3822',
  frog: '#3b5e2e',
  martin: '#354f6b',
  cat: '#7d5224',
  hacker: '#182622',
  grandpa: '#5b3136',
  tal: '#6b2520',
  fischer: '#28364a',
  nakamura: '#332e59',
  magnus: '#234a39',
  engine: '#2a3946',
  custom: '#4a3a27',
};

export function BotAvatar({ avatar, className }: BotAvatarProps) {
  return (
    <span
      className={`bot-avatar ${className ?? ''}`}
      style={{ backgroundColor: AVATAR_BG[avatar] }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" className="bot-avatar-svg">
        {avatar === 'ant' && (
          <g>
            {/* Antennae */}
            <path
              d="M25 18 C21 10, 14 9, 11 12 M39 18 C43 10, 50 9, 53 12"
              fill="none"
              stroke="#e49b6c"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {/* Legs */}
            <path
              d="M22 44 L12 52 M42 44 L52 52 M20 38 L10 38 M44 38 L54 38"
              fill="none"
              stroke="#c45c36"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            {/* Body */}
            <ellipse cx="32" cy="48" rx="11" ry="9" fill="#b94f2b" />
            <circle cx="32" cy="30" r="13" fill="#d96b43" />
            {/* Eyes */}
            <circle cx="26.5" cy="28" r="4" fill="#fff7ec" />
            <circle cx="37.5" cy="28" r="4" fill="#fff7ec" />
            <circle cx="27.2" cy="28.3" r="2" fill="#1c1410" />
            <circle cx="36.8" cy="28.3" r="2" fill="#1c1410" />
            <path
              d="M27 36 Q32 39 37 36"
              fill="none"
              stroke="#3b170b"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>
        )}

        {avatar === 'frog' && (
          <g>
            {/* Perched frog eyes */}
            <circle cx="21" cy="22" r="8.5" fill="#7cb84f" />
            <circle cx="43" cy="22" r="8.5" fill="#7cb84f" />
            <circle cx="21" cy="22" r="5" fill="#f7f5e8" />
            <circle cx="43" cy="22" r="5" fill="#f7f5e8" />
            <circle cx="22" cy="22.5" r="2.4" fill="#172411" />
            <circle cx="42" cy="22.5" r="2.4" fill="#172411" />
            {/* Face */}
            <ellipse cx="32" cy="38" rx="22" ry="15" fill="#7cb84f" />
            <ellipse cx="32" cy="43" rx="16" ry="9" fill="#c7e29c" />
            {/* Cheeks & smile */}
            <circle cx="17" cy="37" r="3" fill="#e88a78" fillOpacity="0.55" />
            <circle cx="47" cy="37" r="3" fill="#e88a78" fillOpacity="0.55" />
            <path
              d="M21 38 Q32 46 43 38"
              fill="none"
              stroke="#27421a"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </g>
        )}

        {avatar === 'martin' && (
          <g>
            {/* Shoulders */}
            <path d="M12 64 C12 49, 52 49, 52 64 Z" fill="#5278a3" />
            {/* Hair */}
            <path
              d="M17 28 C17 13, 47 13, 47 28 L45 24 C38 19, 26 19, 19 24 Z"
              fill="#5d3f2b"
            />
            {/* Face */}
            <circle cx="32" cy="31" r="14" fill="#f1c6a5" />
            <path
              d="M19 26 C21 15, 43 15, 45 26 C40 21, 24 21, 19 26 Z"
              fill="#5d3f2b"
            />
            {/* Glasses */}
            <circle
              cx="26"
              cy="31"
              r="5.2"
              fill="#ffffff"
              fillOpacity="0.22"
              stroke="#242933"
              strokeWidth="2.3"
            />
            <circle
              cx="38"
              cy="31"
              r="5.2"
              fill="#ffffff"
              fillOpacity="0.22"
              stroke="#242933"
              strokeWidth="2.3"
            />
            <path d="M31.2 31 H32.8" stroke="#242933" strokeWidth="2.3" />
            <circle cx="26" cy="31" r="1.5" fill="#1e1b18" />
            <circle cx="38" cy="31" r="1.5" fill="#1e1b18" />
            {/* Mustache */}
            <path
              d="M23 41 Q27.5 37 32 39.5 Q36.5 37 41 41"
              fill="none"
              stroke="#5d3f2b"
              strokeWidth="3.6"
              strokeLinecap="round"
            />
          </g>
        )}

        {avatar === 'cat' && (
          <g>
            {/* Ears */}
            <polygon points="14,28 16,10 29,21" fill="#d98736" />
            <polygon points="50,28 48,10 35,21" fill="#d98736" />
            <polygon points="17,25 18.5,14 26,21" fill="#f2b89b" />
            <polygon points="47,25 45.5,14 38,21" fill="#f2b89b" />
            {/* Head */}
            <ellipse cx="32" cy="37" rx="19" ry="17" fill="#e59746" />
            <ellipse cx="32" cy="43" rx="10" ry="7" fill="#fae5c8" />
            {/* Eyes */}
            <circle cx="24.5" cy="34" r="3.6" fill="#6eb85c" />
            <circle cx="39.5" cy="34" r="3.6" fill="#6eb85c" />
            <ellipse cx="24.5" cy="34" rx="1.3" ry="2.6" fill="#181512" />
            <ellipse cx="39.5" cy="34" rx="1.3" ry="2.6" fill="#181512" />
            {/* Nose & whiskers */}
            <polygon points="30,39 34,39 32,42" fill="#d16666" />
            <path
              d="M9 38 H19 M9 43 H19 M45 38 H55 M45 43 H55"
              stroke="#5c3614"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        )}

        {avatar === 'hacker' && (
          <g>
            {/* Hood */}
            <path
              d="M12 64 C12 44, 15 16, 32 13 C49 16, 52 44, 52 64 Z"
              fill="#26332f"
              stroke="#4f9d69"
              strokeWidth="1.6"
            />
            <ellipse cx="32" cy="34" rx="12" ry="14" fill="#101715" />
            {/* Glowing visor */}
            <rect
              x="21"
              y="28"
              width="22"
              height="7.5"
              rx="2.5"
              fill="#67c27c"
            />
            <path d="M23 30.5 H31" stroke="#c8f7d2" strokeWidth="1.6" />
            {/* Prompt */}
            <path
              d="M24 51 L29 54.5 L24 58 M32 58 H40"
              fill="none"
              stroke="#67c27c"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )}

        {avatar === 'grandpa' && (
          <g>
            {/* Shoulders */}
            <path d="M12 64 C12 49, 52 49, 52 64 Z" fill="#695341" />
            {/* Head */}
            <circle cx="32" cy="35" r="14" fill="#ecc09e" />
            {/* Flat cap */}
            <path d="M16 25 C17 14, 47 14, 48 25 Z" fill="#4f4944" />
            <path
              d="M14 25 H52"
              stroke="#332f2c"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            {/* Glasses & beard */}
            <circle
              cx="26"
              cy="34"
              r="4.5"
              fill="none"
              stroke="#d6b88d"
              strokeWidth="2"
            />
            <circle
              cx="38"
              cy="34"
              r="4.5"
              fill="none"
              stroke="#d6b88d"
              strokeWidth="2"
            />
            <path d="M30.5 34 H33.5" stroke="#d6b88d" strokeWidth="2" />
            <circle cx="26" cy="34" r="1.4" fill="#231c17" />
            <circle cx="38" cy="34" r="1.4" fill="#231c17" />
            <path
              d="M21 42 C24 52, 40 52, 43 42 C38 40, 26 40, 21 42 Z"
              fill="#ede8de"
            />
          </g>
        )}

        {avatar === 'tal' && (
          <g>
            {/* Tactical flame */}
            <path
              d="M34 9 C38 20, 27 25, 27 33 C27 37, 30 40, 33 40 C37 40, 40 36, 39 30 C46 35, 50 43, 50 51 A18 18 0 1 1 14 51 C14 37, 23 24, 34 9 Z"
              fill="#d96734"
            />
            <path
              d="M33 25 C35 32, 29 36, 29 41 C29 46, 33 49, 36 49 C40 49, 43 46, 43 41 C43 35, 39 30, 33 25 Z"
              fill="#f2b84b"
            />
          </g>
        )}

        {avatar === 'fischer' && (
          <g>
            {/* Classic knight crest */}
            <path
              d="M18 54 H46 M21 49 H43 M24 49 C24 38, 32 36, 32 28 C32 24, 29 22, 26 22 C23 22, 20 25, 19 28 L15 24 C18 16, 24 11, 33 11 C42 11, 47 18, 47 28 C47 37, 42 41, 42 49"
              fill="#e8dcc4"
              stroke="#241e18"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="27" cy="18" r="1.8" fill="#241e18" />
          </g>
        )}

        {avatar === 'nakamura' && (
          <g>
            {/* Blitz lightning + glasses */}
            <polygon
              points="36,8 19,35 31,35 27,56 46,28 34,28"
              fill="#f2b84b"
              stroke="#fff4d6"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </g>
        )}

        {avatar === 'magnus' && (
          <g>
            {/* Champion silhouette + crown */}
            <path d="M12 64 C12 49, 52 49, 52 64 Z" fill="#2f664d" />
            <circle cx="32" cy="36" r="13" fill="#f0c7a5" />
            <path
              d="M19 32 C19 20, 45 20, 45 32 C41 26, 23 26, 19 32 Z"
              fill="#6e4b2e"
            />
            {/* Brass crown */}
            <polygon
              points="20,22 18,11 26,16 32,9 38,16 46,11 44,22"
              fill="#d89d4e"
              stroke="#fce2a6"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <circle cx="27" cy="36" r="1.6" fill="#1e1b18" />
            <circle cx="37" cy="36" r="1.6" fill="#1e1b18" />
            <path
              d="M27 42 Q32 44.5 37 42"
              fill="none"
              stroke="#6e4b2e"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        )}

        {avatar === 'engine' && (
          <g>
            <path
              d="M24 10 V17 M32 10 V17 M40 10 V17 M24 47 V54 M32 47 V54 M40 47 V54 M10 24 H17 M10 32 H17 M10 40 H17 M47 24 H54 M47 32 H54 M47 40 H54"
              stroke="#89b0cc"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <rect
              x="17"
              y="17"
              width="30"
              height="30"
              rx="4"
              fill="#425a6e"
              stroke="#a8cce6"
              strokeWidth="2"
            />
            <rect x="24" y="24" width="16" height="16" rx="2" fill="#d89d4e" />
          </g>
        )}

        {avatar === 'custom' && (
          <g fill="none" stroke="#ede8de" strokeWidth="3" strokeLinecap="round">
            <path d="M14 21 H50 M14 32 H50 M14 43 H50" />
            <circle cx="24" cy="21" r="4.5" fill="#d89d4e" stroke="#161412" />
            <circle cx="41" cy="32" r="4.5" fill="#d89d4e" stroke="#161412" />
            <circle cx="29" cy="43" r="4.5" fill="#d89d4e" stroke="#161412" />
          </g>
        )}
      </svg>
    </span>
  );
}
