import { NavLink } from 'react-router-dom'
import { useTheme } from '../theme/ThemeProvider'

const TABS = [
  { to: '/', key: 'tab_home', icon: 'M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z' },
  { to: '/quests', key: 'tab_quests', icon: 'M13 2L4 14h7l-1 8 9-12h-7z' },
  { to: '/progress', key: 'tab_progress', icon: 'M12 2l3 7h7l-5.5 4.5 2 7.5L12 16l-6.5 5 2-7.5L2 9h7z' },
  { to: '/shop', key: 'tab_shop', icon: 'M4 7h16l-1.5 12a2 2 0 01-2 2h-9a2 2 0 01-2-2zM9 7a3 3 0 016 0' },
  { to: '/body', key: 'tab_body', icon: 'M12 21s-7-4.5-9-9a5 5 0 019-3 5 5 0 019 3c-2 4.5-9 9-9 9z' },
]

export function TabBar() {
  const { t } = useTheme()
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-line pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-lg grid grid-cols-5">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to === '/'}
            className={({ isActive }) => `flex flex-col items-center py-2 text-xs ${isActive ? 'text-primary font-semibold' : 'text-muted'}`}
          >
            <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
              <path d={tab.icon} />
            </svg>
            {t(tab.key)}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
