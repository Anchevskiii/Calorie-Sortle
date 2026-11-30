import { LogOut } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

const NAV_LINK_BASE = 'rounded-md px-3 py-1.5 text-sm font-medium transition-colors';

export function AppLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
          <div className="flex items-center gap-6">
            <Link to="/" className="text-base font-semibold tracking-tight text-stone-900">
              CalorieSort
            </Link>
            <nav className="flex items-center gap-1">
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `${NAV_LINK_BASE} ${
                    isActive ? 'bg-stone-100 text-stone-900' : 'text-stone-600 hover:text-stone-900'
                  }`
                }
              >
                Igra
              </NavLink>
              <NavLink
                to="/leaderboard"
                className={({ isActive }) =>
                  `${NAV_LINK_BASE} ${
                    isActive ? 'bg-stone-100 text-stone-900' : 'text-stone-600 hover:text-stone-900'
                  }`
                }
              >
                Lestvice
              </NavLink>
              {user && (
                <NavLink
                  to="/profile"
                  className={({ isActive }) =>
                    `${NAV_LINK_BASE} ${
                      isActive ? 'bg-stone-100 text-stone-900' : 'text-stone-600 hover:text-stone-900'
                    }`
                  }
                >
                  Profil
                </NavLink>
              )}
              {user?.role === 'admin' && (
                <NavLink
                  to="/admin"
                  className={({ isActive }) =>
                    `${NAV_LINK_BASE} ${
                      isActive ? 'bg-stone-100 text-stone-900' : 'text-stone-600 hover:text-stone-900'
                    }`
                  }
                >
                  Admin
                </NavLink>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <span className="text-sm text-stone-600">{user.username}</span>
                <button
                  type="button"
                  onClick={logout}
                  title="Odjava"
                  className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Odjava</span>
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="rounded-lg bg-stone-900 px-3.5 py-1.5 text-sm font-medium text-stone-50 hover:bg-stone-800"
              >
                Prijava
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
