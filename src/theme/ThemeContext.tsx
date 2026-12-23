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
  BOARD_SCALES,
  BOARD_THEMES,
  DEFAULT_BOARD_SCALE,
  DEFAULT_BOARD_THEME,
  DEFAULT_PIECE_STYLE,
  DEFAULT_UI_SCALE,
  PIECE_STYLES,
  UI_SCALES,
  getBoardScale,
  getBoardTheme,
  getUiScale,
  stepBoardScale as stepBoardScaleHelper,
  stepUiScale as stepUiScaleHelper,
  type BoardScaleId,
  type BoardThemeId,
  type PieceStyleId,
  type UiScaleId,
} from './themes';

const STORAGE_KEY = 'ddchess_theme_v1';

interface StoredTheme {
  boardTheme: BoardThemeId;
  pieceStyle: PieceStyleId;
  uiScale: UiScaleId;
  boardScale: BoardScaleId;
}

function isBoardThemeId(val: unknown): val is BoardThemeId {
  return BOARD_THEMES.some((t) => t.id === val);
}

function isPieceStyleId(val: unknown): val is PieceStyleId {
  return PIECE_STYLES.some((s) => s.id === val);
}

function isUiScaleId(val: unknown): val is UiScaleId {
  return UI_SCALES.some((s) => s.id === val);
}

function isBoardScaleId(val: unknown): val is BoardScaleId {
  return BOARD_SCALES.some((s) => s.id === val);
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
          uiScale: isUiScaleId(parsed.uiScale)
            ? parsed.uiScale
            : DEFAULT_UI_SCALE,
          boardScale: isBoardScaleId(parsed.boardScale)
            ? parsed.boardScale
            : DEFAULT_BOARD_SCALE,
        };
      }
    } catch {
      // Ignore invalid JSON or storage access errors
    }
  }
  return {
    boardTheme: DEFAULT_BOARD_THEME,
    pieceStyle: DEFAULT_PIECE_STYLE,
    uiScale: DEFAULT_UI_SCALE,
    boardScale: DEFAULT_BOARD_SCALE,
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
  uiScale: UiScaleId;
  boardScale: BoardScaleId;
  setBoardTheme: (id: BoardThemeId) => void;
  setPieceStyle: (id: PieceStyleId) => void;
  setThemeCombo: (boardTheme: BoardThemeId, pieceStyle: PieceStyleId) => void;
  setUiScale: (id: UiScaleId) => void;
  setBoardScale: (id: BoardScaleId) => void;
  stepUiScale: (delta: -1 | 1) => void;
  stepBoardScale: (delta: -1 | 1) => void;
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
      setState((prev) => {
        const next = { ...prev, boardTheme, pieceStyle };
        saveStoredTheme(next);
        return next;
      });
    },
    []
  );

  const setUiScale = useCallback((uiScale: UiScaleId) => {
    setState((prev) => {
      const next = { ...prev, uiScale };
      saveStoredTheme(next);
      return next;
    });
  }, []);

  const setBoardScale = useCallback((boardScale: BoardScaleId) => {
    setState((prev) => {
      const next = { ...prev, boardScale };
      saveStoredTheme(next);
      return next;
    });
  }, []);

  const stepUiScale = useCallback((delta: -1 | 1) => {
    setState((prev) => {
      const next = { ...prev, uiScale: stepUiScaleHelper(prev.uiScale, delta) };
      saveStoredTheme(next);
      return next;
    });
  }, []);

  const stepBoardScale = useCallback((delta: -1 | 1) => {
    setState((prev) => {
      const next = {
        ...prev,
        boardScale: stepBoardScaleHelper(prev.boardScale, delta),
      };
      saveStoredTheme(next);
      return next;
    });
  }, []);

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

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const uiPreset = getUiScale(state.uiScale);
    const boardPreset = getBoardScale(state.boardScale);
    const root = document.documentElement;
    root.style.fontSize = `${(16 * uiPreset.factor).toFixed(2)}px`;
    root.style.setProperty('--ui-scale', String(uiPreset.factor));
    root.style.setProperty('--board-scale', String(boardPreset.factor));
    root.dataset.uiScale = uiPreset.id;
    root.dataset.boardScale = boardPreset.id;
  }, [state.uiScale, state.boardScale]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      boardTheme: state.boardTheme,
      pieceStyle: state.pieceStyle,
      uiScale: state.uiScale,
      boardScale: state.boardScale,
      setBoardTheme,
      setPieceStyle,
      setThemeCombo,
      setUiScale,
      setBoardScale,
      stepUiScale,
      stepBoardScale,
    }),
    [
      state.boardTheme,
      state.pieceStyle,
      state.uiScale,
      state.boardScale,
      setBoardTheme,
      setPieceStyle,
      setThemeCombo,
      setUiScale,
      setBoardScale,
      stepUiScale,
      stepBoardScale,
    ]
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
  uiScale: UiScaleId;
  boardScale: BoardScaleId;
} {
  const ctx = useContext(ThemeContext);
  return {
    boardTheme: ctx?.boardTheme ?? DEFAULT_BOARD_THEME,
    pieceStyle: ctx?.pieceStyle ?? DEFAULT_PIECE_STYLE,
    uiScale: ctx?.uiScale ?? DEFAULT_UI_SCALE,
    boardScale: ctx?.boardScale ?? DEFAULT_BOARD_SCALE,
  };
}
