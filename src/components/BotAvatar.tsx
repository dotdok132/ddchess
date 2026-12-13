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

const AVATAR_BASE = `${import.meta.env.BASE_URL}avatars/`;

export function BotAvatar({ avatar, className }: BotAvatarProps) {
  return (
    <span
      className={`bot-avatar ${className ?? ''}`}
      style={{ backgroundColor: AVATAR_BG[avatar] }}
      aria-hidden="true"
    >
      <img
        src={`${AVATAR_BASE}${avatar}.webp`}
        alt=""
        className="bot-avatar-img"
        decoding="async"
        draggable={false}
      />
    </span>
  );
}
