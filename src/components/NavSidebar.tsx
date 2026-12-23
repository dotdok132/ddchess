import { useI18n } from '../i18n/I18nContext';
import type { TranslationKey } from '../i18n/translations';
import { LanguageSwitcher } from './LanguageSwitcher';

export type AppTab = 'home' | 'bots' | 'play' | 'puzzles' | 'analysis';

interface NavSidebarProps {
  activeTab: AppTab;
  hasActiveGame: boolean;
  engineReady: boolean;
  engineError: string | null;
  soundEnabled: boolean;
  showEvalInGame: boolean;
  onSelectTab: (tab: AppTab) => void;
  onOpenTheme: () => void;
  onToggleSound: () => void;
  onToggleShowEval: () => void;
}

const NAV_ITEMS: Array<{ id: AppTab; labelKey: TranslationKey }> = [
  { id: 'home', labelKey: 'nav.home' },
  { id: 'bots', labelKey: 'nav.bots' },
  { id: 'play', labelKey: 'nav.play' },
  { id: 'puzzles', labelKey: 'nav.puzzles' },
  { id: 'analysis', labelKey: 'nav.analysis' },
];

function NavIcon({ id }: { id: AppTab }) {
  return (
    <svg viewBox="0 0 24 24" className="nav-icon-svg" aria-hidden="true">
      {id === 'home' && (
        <path
          d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1v-9.5z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      )}
      {id === 'bots' && (
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="5" y="7" width="14" height="12" rx="2.5" />
          <path d="M12 3v4M9 12.5h.01M15 12.5h.01M9.5 16h5" />
        </g>
      )}
      {id === 'play' && (
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 20h12M8 20l1.5-8h5L16 20M9.5 12c-.5-2.5 1-5 2.5-6 1.5 1 3 3.5 2.5 6" />
          <circle cx="12" cy="5" r="1.5" />
        </g>
      )}
      {id === 'puzzles' && (
        <path
          d="M9.5 4a2.5 2.5 0 0 1 5 0h2.5a1.5 1.5 0 0 1 1.5 1.5v3a2.5 2.5 0 0 1 0 5v3A1.5 1.5 0 0 1 17 18h-3a2.5 2.5 0 0 1-5 0H6a1.5 1.5 0 0 1-1.5-1.5v-3.2a2.5 2.5 0 0 1 0-4.6V5.5A1.5 1.5 0 0 1 6 4h3.5z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      )}
      {id === 'analysis' && (
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="6" />
          <path d="m20 20-4.2-4.2" />
        </g>
      )}
    </svg>
  );
}

export function NavSidebar({
  activeTab,
  hasActiveGame,
  engineReady,
  engineError,
  soundEnabled,
  showEvalInGame,
  onSelectTab,
  onOpenTheme,
  onToggleSound,
  onToggleShowEval,
}: NavSidebarProps) {
  const { t } = useI18n();

  const engineLabel = engineError
    ? t('nav.engineError')
    : engineReady
      ? 'Stockfish 19'
      : t('nav.engineLoading');

  return (
    <nav className="nav-sidebar" aria-label={t('nav.aria')}>
      <div className="nav-brand-block">
        <button
          type="button"
          className="nav-brand-btn"
          onClick={() => onSelectTab('home')}
        >
          DDChess
        </button>
      </div>

      <div className="nav-items">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${isActive ? 'is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectTab(item.id)}
            >
              <NavIcon id={item.id} />
              <span className="nav-item-label">{t(item.labelKey)}</span>
              {item.id === 'play' && hasActiveGame && (
                <span
                  className="nav-live-dot"
                  aria-label={t('nav.activeGame')}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="nav-lang-wrap">
        <div className="nav-util-row">
          <button
            type="button"
            className="btn btn-secondary btn-xs nav-util-btn"
            onClick={onToggleSound}
            title={soundEnabled ? t('common.soundOn') : t('common.soundOff')}
            aria-label={soundEnabled ? t('common.soundOn') : t('common.soundOff')}
            aria-pressed={soundEnabled}
          >
            {soundEnabled ? '🔊' : '🔇'}
          </button>
          <button
            type="button"
            className={`btn btn-secondary btn-xs nav-util-btn ${
              showEvalInGame ? 'is-toggled' : ''
            }`}
            onClick={onToggleShowEval}
            title={showEvalInGame ? t('common.evalOn') : t('common.evalOff')}
            aria-pressed={showEvalInGame}
          >
            Eval
          </button>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-xs btn-full theme-trigger-btn"
          onClick={onOpenTheme}
          title={t('theme.dialogTitle')}
        >
          <span className="theme-btn-swatch" aria-hidden="true" />
          <span>{t('theme.btnLabel')}</span>
        </button>
        <LanguageSwitcher />
      </div>

      <div className="nav-footer">
        <span
          className={`status-dot ${
            engineError ? 'is-error' : engineReady ? 'is-ready' : ''
          }`}
          aria-hidden="true"
        />
        <span className="nav-engine-text">{engineLabel}</span>
      </div>
    </nav>
  );
}
