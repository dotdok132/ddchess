export type TimeControlId =
  | 'unlimited'
  | '1+0'
  | '3+0'
  | '3+2'
  | '5+0'
  | '10+0';

export interface TimeControlPreset {
  id: TimeControlId;
  label: string;
  initialMs: number;
  incrementMs: number;
  category: 'unlimited' | 'bullet' | 'blitz' | 'rapid';
}

export const DEFAULT_TIME_CONTROL: TimeControlId = 'unlimited';

export const TIME_CONTROLS: readonly TimeControlPreset[] = [
  {
    id: 'unlimited',
    label: '∞',
    initialMs: 0,
    incrementMs: 0,
    category: 'unlimited',
  },
  {
    id: '1+0',
    label: '1+0',
    initialMs: 60_000,
    incrementMs: 0,
    category: 'bullet',
  },
  {
    id: '3+0',
    label: '3+0',
    initialMs: 180_000,
    incrementMs: 0,
    category: 'blitz',
  },
  {
    id: '3+2',
    label: '3+2',
    initialMs: 180_000,
    incrementMs: 2_000,
    category: 'blitz',
  },
  {
    id: '5+0',
    label: '5+0',
    initialMs: 300_000,
    incrementMs: 0,
    category: 'blitz',
  },
  {
    id: '10+0',
    label: '10+0',
    initialMs: 600_000,
    incrementMs: 0,
    category: 'rapid',
  },
];

export function getTimeControl(id: string): TimeControlPreset {
  return TIME_CONTROLS.find((tc) => tc.id === id) ?? TIME_CONTROLS[0];
}

export function formatClockMs(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped < 10_000) {
    const tenths = Math.floor(clamped / 100);
    const secs = Math.floor(tenths / 10);
    const remTenths = tenths % 10;
    return `0:${String(secs).padStart(2, '0')}.${remTenths}`;
  }
  const totalSeconds = Math.ceil(clamped / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
