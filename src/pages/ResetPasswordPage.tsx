import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, KeyRound, Loader2 } from 'lucide-react';
import { apiRequest } from '../lib/api';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!token) {
      setError('This password reset link is invalid.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiRequest<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      });
      setSuccess(data.message);
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-md mx-auto px-4 py-16">
      <div className="bg-white border border-[#dfe5e0] rounded-2xl shadow-lg overflow-hidden">
        <div className="bg-[#0b4f3a] text-white px-6 py-5 flex items-center gap-2.5">
          <KeyRound className="w-5 h-5 text-emerald-200" />
          <h1 className="text-lg font-bold">Create a New Password</h1>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-800">
              {error}
            </div>
          )}
          {success && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-3 text-sm text-emerald-800 flex gap-2">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <div>
                <p>{success}</p>
                <Link to="/" className="mt-2 inline-block font-semibold underline">
                  Return to sign in
                </Link>
              </div>
            </div>
          )}

          {!success && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="new-password"
                  className="w-full rounded-lg border border-[#d0d8d2] px-3.5 py-2.5 text-sm focus:border-[#0b4f3a] focus:outline-none focus:ring-2 focus:ring-[#0b4f3a]/15"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  className="w-full rounded-lg border border-[#d0d8d2] px-3.5 py-2.5 text-sm focus:border-[#0b4f3a] focus:outline-none focus:ring-2 focus:ring-[#0b4f3a]/15"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#0b4f3a] hover:bg-[#073628] text-white py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                Reset Password
              </button>
            </>
          )}
        </form>
      </div>
    </main>
  );
}
