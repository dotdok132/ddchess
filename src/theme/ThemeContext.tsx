import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  BOARD_THEMES,
  DEFAULT_BOARD_THEME,
  DEFAULT_PIECE_STYLE,
  PIECE_STYLES,
  getBoardTheme,
  type BoardThemeId,
  type PieceStyleId,
} from './themes';

const STORAGE_KEY = 'ddchess_theme_v1';

interface StoredTheme {
  boardTheme: BoardThemeId;
  pieceStyle: PieceStyleId;
}

function isBoardThemeId(val: unknown): val is BoardThemeId {
  return BOARD_THEMES.some((t) => t.id === val);
}

function isPieceStyleId(val: unknown): val is PieceStyleId {
  return PIECE_STYLES.some((s) => s.id === val);
}

function loadInitialTheme(): StoredTheme {
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredTheme>;
        return {
          boardTheme: isBoardThemeId(parsed.boardTheme)
            ? parsed.boardTheme
            : DEFAULT_BOARD_THEME,
          pieceStyle: isPieceStyleId(parsed.pieceStyle)
            ? parsed.pieceStyle
            : DEFAULT_PIECE_STYLE,
        };
      }
    } catch {
      // Ignore invalid JSON or storage access errors
    }
  }
  return {
    boardTheme: DEFAULT_BOARD_THEME,
    pieceStyle: DEFAULT_PIECE_STYLE,
  };
}

function saveStoredTheme(next: StoredTheme): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

interface ThemeContextValue {
  boardTheme: BoardThemeId;
  pieceStyle: PieceStyleId;
  setBoardTheme: (id: BoardThemeId) => void;
  setPieceStyle: (id: PieceStyleId) => void;
  setThemeCombo: (boardTheme: BoardThemeId, pieceStyle: PieceStyleId) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StoredTheme>(loadInitialTheme);

  const setBoardTheme = useCallback((boardTheme: BoardThemeId) => {
    setState((prev) => {
      const next = { ...prev, boardTheme };
      saveStoredTheme(next);
      return next;
    });
  }, []);

  const setPieceStyle = useCallback((pieceStyle: PieceStyleId) => {
    setState((prev) => {
      const next = { ...prev, pieceStyle };
      saveStoredTheme(next);
      return next;
    });
  }, []);

  const setThemeCombo = useCallback(
    (boardTheme: BoardThemeId, pieceStyle: PieceStyleId) => {
      const next = { boardTheme, pieceStyle };
      setState(next);
      saveStoredTheme(next);
    },
    []
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const theme = getBoardTheme(state.boardTheme);
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--sq-light', theme.sqLight);
    rootStyle.setProperty('--sq-dark', theme.sqDark);
    rootStyle.setProperty('--sq-light-coord', theme.sqLightCoord);
    rootStyle.setProperty('--sq-dark-coord', theme.sqDarkCoord);
    rootStyle.setProperty('--sq-last-move', theme.sqLastMove);
    rootStyle.setProperty('--sq-selected', theme.sqSelected);
    rootStyle.setProperty('--board-border', theme.boardBorder);
  }, [state.boardTheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      boardTheme: state.boardTheme,
      pieceStyle: state.pieceStyle,
      setBoardTheme,
      setPieceStyle,
      setThemeCombo,
    }),
    [state.boardTheme, state.pieceStyle, setBoardTheme, setPieceStyle, setThemeCombo]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}

export function useThemeOptional(): {
  boardTheme: BoardThemeId;
  pieceStyle: PieceStyleId;
} {
  const ctx = useContext(ThemeContext);
  return {
    boardTheme: ctx?.boardTheme ?? DEFAULT_BOARD_THEME,
    pieceStyle: ctx?.pieceStyle ?? DEFAULT_PIECE_STYLE,
  };
}
