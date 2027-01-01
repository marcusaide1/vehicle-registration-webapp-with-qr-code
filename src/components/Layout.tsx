import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  ShieldCheck,
  Menu,
  X,
  LogOut,
  User as UserIcon,
  ScanLine,
  LayoutDashboard,
  Shield,
  QrCode,
  FilePlus2,
  CreditCard,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { roleLabel } from '../lib/format';
import { AuthModal } from './AuthModal';
import { NdpaModal } from './NdpaModal';

export function Layout() {
  const { user, isPrivileged, openAuthModal, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [ndpaOpen, setNdpaOpen] = useState(false);

  const navLinks = [
    { to: '/', label: 'Home', end: true },
    { to: '/register', label: 'Register Vehicle', icon: FilePlus2 },
    { to: '/qr', label: 'QR & ID Cards', icon: QrCode },
    { to: '/driver-id', label: 'Driver ID', icon: CreditCard },
    { to: '/verify', label: 'Scan / Verify', icon: ScanLine },
    ...(user ? [{ to: '/dashboard', label: 'My Dashboard', icon: LayoutDashboard }] : []),
    ...(isPrivileged ? [{ to: '/admin', label: 'Admin Portal', icon: Shield }] : []),
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f7f5]">
      {/* Top Regulatory Bar */}
      <div className="no-print bg-[#073628] text-emerald-100 text-[11px] border-b border-emerald-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-8 flex items-center justify-between">
          <span className="flex items-center gap-2 font-medium truncate">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-400" />
            Official Vehicle Registration &amp; Digital Driver Identification Registry
          </span>
          <button
            type="button"
            onClick={() => setNdpaOpen(true)}
            className="hidden sm:inline-flex items-center gap-1 text-emerald-200 hover:text-white underline underline-offset-2 cursor-pointer"
          >
            NDPA 2023 Compliant · Privacy Notice
          </button>
        </div>
      </div>

      {/* Main Header */}
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#dfe5e0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-[#0b4f3a] text-white flex items-center justify-center shadow-xs">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <p className="text-base font-extrabold tracking-tight text-[#0b4f3a]">VREG ID</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                Vehicle Registry
              </p>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-1">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-3 py-2 rounded-lg text-sm font-semibold transition ${
                    isActive
                      ? 'bg-[#0b4f3a]/10 text-[#0b4f3a]'
                      : 'text-slate-600 hover:text-[#0b4f3a] hover:bg-slate-100/70'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-2.5">
            {user ? (
              <>
                <div className="text-right leading-tight pr-1">
                  <p className="text-xs font-bold text-[#111d18]">{user.full_name}</p>
                  <p className="text-[10px] font-semibold text-[#0b4f3a] uppercase">{roleLabel(user.role)}</p>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  title="Sign out"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfe5e0] hover:border-rose-300 hover:text-rose-700 px-3 py-2 text-xs font-semibold text-slate-600 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={openAuthModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b4f3a] hover:bg-[#073628] text-white px-4 py-2 text-sm font-semibold transition cursor-pointer"
              >
                <UserIcon className="w-4 h-4" />
                Sign In
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden p-2 rounded-lg border border-[#dfe5e0] text-slate-700"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-[#dfe5e0] bg-white px-4 py-3 space-y-1">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block px-3 py-2.5 rounded-lg text-sm font-semibold ${
                    isActive ? 'bg-[#0b4f3a]/10 text-[#0b4f3a]' : 'text-slate-700'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-2 mt-2 border-t border-[#edf1ee]">
              {user ? (
                <div className="flex items-center justify-between px-3 py-1">
                  <div>
                    <p className="text-sm font-bold text-[#111d18]">{user.full_name}</p>
                    <p className="text-xs text-[#0b4f3a] font-medium">{roleLabel(user.role)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => { logout(); setMobileOpen(false); }}
                    className="text-xs font-semibold text-rose-700 border border-rose-200 px-3 py-1.5 rounded-lg"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => { openAuthModal(); setMobileOpen(false); }}
                  className="w-full rounded-lg bg-[#0b4f3a] text-white py-2.5 text-sm font-semibold"
                >
                  Sign In
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="no-print bg-white border-t border-[#dfe5e0] mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-4 gap-8 text-sm">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#0b4f3a] text-white flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <span className="font-extrabold text-[#0b4f3a] tracking-tight">VREG ID Portal</span>
            </div>
            <p className="text-slate-600 max-w-md text-xs leading-relaxed">
              Centralized Vehicle Registration and Driver Identification Management System providing online
              registration, payment verification, encrypted NIN handling, QR &amp; Code 128 digital identification,
              and role-gated enforcement verification.
            </p>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
              Sandbox Mode Active: Paystack / Flutterwave &amp; NIMC Adapters Simulated
            </span>
          </div>
          <div>
            <p className="font-bold text-[#111d18] mb-3 text-xs uppercase tracking-wider">Services</p>
            <ul className="space-y-2 text-xs text-slate-600">
              <li><Link to="/register" className="hover:text-[#0b4f3a]">Register a Vehicle</Link></li>
              <li><Link to="/qr" className="hover:text-[#0b4f3a]">QR Code Generation</Link></li>
              <li><Link to="/driver-id" className="hover:text-[#0b4f3a]">Driver Identification Card</Link></li>
              <li><Link to="/verify" className="hover:text-[#0b4f3a]">Verify / Scan QR Code</Link></li>
            </ul>
          </div>
          <div>
            <p className="font-bold text-[#111d18] mb-3 text-xs uppercase tracking-wider">Governance</p>
            <ul className="space-y-2 text-xs text-slate-600">
              <li><Link to="/dashboard" className="hover:text-[#0b4f3a]">Owner Dashboard</Link></li>
              <li><Link to="/admin" className="hover:text-[#0b4f3a]">Admin &amp; Officer Portal</Link></li>
              <li>
                <button
                  type="button"
                  onClick={() => setNdpaOpen(true)}
                  className="hover:text-[#0b4f3a] cursor-pointer"
                >
                  NDPA 2023 Privacy &amp; Security
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[#edf1ee] py-4 text-center text-[11px] text-slate-500">
          © {new Date().getFullYear()} VREG ID — Vehicle Registration &amp; Driver Identification Management System.
        </div>
      </footer>

      <AuthModal />
      <NdpaModal open={ndpaOpen} onClose={() => setNdpaOpen(false)} />
    </div>
  );
}
