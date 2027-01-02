import { useEffect, useState } from 'react';
import { X, ShieldCheck, LogIn, UserPlus, Loader2, Lock, KeyRound, ArrowLeft } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { apiRequest } from '../lib/api';

export function AuthModal() {
  const { authModalOpen, closeAuthModal, login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!authModalOpen) return;
    setError('');
    setPassword('');
    setConfirmPassword('');
    setSuccess('');
  }, [authModalOpen]);

  if (!authModalOpen) return null;

  const switchMode = (nextMode: 'login' | 'register' | 'forgot') => {
    setMode(nextMode);
    setError('');
    setSuccess('');
    setPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (mode === 'forgot') {
      setSubmitting(true);
      try {
        const data = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim() }),
        });
        setSuccess(data.message);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not process password reset.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register') {
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
        });
      }
      closeAuthModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-[#dfe5e0] w-full max-w-md shadow-xl overflow-hidden">
        <div className="bg-[#0b4f3a] text-white px-6 py-4 flex items-center justify-between border-b-2 border-[#b47b1e]">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-200" />
            <h2 className="text-base font-bold">
              {mode === 'login'
                ? 'Sign In to VREG ID'
                : mode === 'register'
                  ? 'Create Vehicle Owner Account'
                  : 'Reset Your Password'}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close sign in dialog"
            className="text-white/80 hover:text-white p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {mode !== 'forgot' && (
            <div className="grid grid-cols-2 rounded-lg bg-[#f0f3f1] p-1 text-sm font-semibold">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2 rounded-md transition cursor-pointer ${
                  mode === 'login' ? 'bg-white text-[#0b4f3a] shadow-xs' : 'text-slate-600'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`py-2 rounded-md transition cursor-pointer ${
                  mode === 'register' ? 'bg-white text-[#0b4f3a] shadow-xs' : 'text-slate-600'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}
          {success && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5" autoComplete="on">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Adebayo Ogunleye"
                    autoComplete="name"
                    className="w-full rounded-lg border border-[#d0d8d2] px-3.5 py-2.5 text-sm focus:border-[#0b4f3a] focus:outline-none focus:ring-2 focus:ring-[#0b4f3a]/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                  <input
                    required
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08012345678"
                    autoComplete="tel"
                    className="w-full rounded-lg border border-[#d0d8d2] px-3.5 py-2.5 text-sm focus:border-[#0b4f3a] focus:outline-none focus:ring-2 focus:ring-[#0b4f3a]/15"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                autoComplete="email"
                className="w-full rounded-lg border border-[#d0d8d2] px-3.5 py-2.5 text-sm focus:border-[#0b4f3a] focus:outline-none focus:ring-2 focus:ring-[#0b4f3a]/15"
              />
            </div>

            {mode !== 'forgot' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={mode === 'register' ? 8 : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="w-full rounded-lg border border-[#d0d8d2] px-3.5 py-2.5 text-sm focus:border-[#0b4f3a] focus:outline-none focus:ring-2 focus:ring-[#0b4f3a]/15"
                />
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                  className="w-full rounded-lg border border-[#d0d8d2] px-3.5 py-2.5 text-sm focus:border-[#0b4f3a] focus:outline-none focus:ring-2 focus:ring-[#0b4f3a]/15"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#0b4f3a] hover:bg-[#073628] text-white py-2.5 text-sm font-semibold transition cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : mode === 'forgot' ? (
                <KeyRound className="w-4 h-4" />
              ) : mode === 'login' ? (
                <LogIn className="w-4 h-4" />
              ) : (
                <UserPlus className="w-4 h-4" />
              )}
              {mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                  ? 'Create Owner Account'
                  : 'Send Reset Link'}
            </button>

            {mode === 'login' && (
              <button
                type="button"
                onClick={() => switchMode('forgot')}
                className="w-full text-xs font-semibold text-[#0b4f3a] hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            )}
            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0b4f3a] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </button>
            )}
          </form>

          <div className="pt-3 border-t border-[#edf1ee] flex items-start gap-2 text-[11px] text-slate-500 leading-relaxed">
            <Lock className="w-3.5 h-3.5 text-[#0b4f3a] shrink-0 mt-0.5" />
            <p>
              {mode === 'register'
                ? 'Public registration creates Vehicle Owner accounts only. Registration Officer, Enforcement Officer, and System Admin accounts must be provisioned by an authorised administrator.'
                : 'Account permissions are verified server-side from your authenticated role. Staff and enforcement accounts are provisioned by an authorised System Administrator.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
