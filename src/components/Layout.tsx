import { BarChart3, DoorOpen, Droplets, MessageSquareText, Settings } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { useSaveFailed } from '../hooks/useBook'
import { UpdateNotice } from './UpdateNotice'

const PAGES = [
  { to: '/', label: 'Rent', icon: DoorOpen },
  { to: '/payments', label: 'M-PESA', icon: MessageSquareText },
  { to: '/water', label: 'Water', icon: Droplets },
  { to: '/report', label: 'Report', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
]

/** Along the bottom on a phone, within reach of a thumb. Along the top on anything wider. */
export function Layout() {
  const failed = useSaveFailed()
  return (
    <div className="flex min-h-dvh flex-col sm:flex-col-reverse sm:justify-end">
      <div className="flex-1 sm:flex-none">
        {failed && (
          <p role="alert" className="bg-bad-bg px-5 py-3 font-medium text-bad">
            Your browser would not save the last change. Its storage may be full or blocked. Save a backup in Settings before you
            close this page.
          </p>
        )}
        <Outlet />
        <UpdateNotice />
      </div>
      <nav
        aria-label="Main"
        className="sticky bottom-0 z-10 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] sm:static sm:border-t-0 sm:border-b"
      >
        <ul className="mx-auto flex max-w-4xl items-center sm:gap-2 sm:px-5">
          <li className="mr-auto hidden items-center gap-2 text-xl font-extrabold sm:flex">
            <img src="/icon.svg" alt="" className="size-8 rounded-lg" /> Pangisha
          </li>
          {PAGES.map(({ to, label, icon: Icon }) => (
            <li key={to} className="flex-1 sm:flex-none">
              <NavLink
                to={to}
                end={to === '/'}
                className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-sm font-medium text-muted aria-[current=page]:font-bold aria-[current=page]:text-accent-text sm:flex-row sm:gap-2 sm:px-3 sm:text-base"
              >
                <Icon aria-hidden className="size-5" /> {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}

export const page = 'mx-auto max-w-4xl px-5 pt-7 pb-14'
