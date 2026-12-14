import React, { useState } from 'react';
import { Eye, EyeOff, Loader2, Mail, X } from 'lucide-react';
import {
  resetPasswordWithEmail,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../lib/firebase.ts';

interface AuthDialogProps {
  open: boolean;
  initialMode?: 'signin' | 'signup';
  onClose: () => void;
  onSuccess?: () => void;
}

export function GoogleLogoIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.44c-.28 1.48-1.12 2.73-2.38 3.57v2.96h3.85c2.25-2.07 3.58-5.12 3.58-8.77z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.85-2.96c-1.07.72-2.44 1.15-4.09 1.15-3.14 0-5.8-2.12-6.75-4.97H1.28v3.06C3.25 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.25 14.31c-.24-.72-.38-1.49-.38-2.31s.14-1.59.38-2.31V6.63H1.28C.47 8.24 0 10.07 0 12s.47 3.76 1.28 5.37l3.97-3.06z"
      />
      <path
        fill="#EA4335"
        d="M12 4.72c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.7 1.28 6.63l3.97 3.06c.95-2.85 3.61-4.97 6.75-4.97z"
      />
    </svg>
  );
}

function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
  const msg = err instanceof Error ? err.message : String(err);

  if (code.includes('popup-closed-by-user')) {
    return 'Google sign-in window was closed before completing.';
  }
  if (code.includes('operation-not-allowed')) {
    return 'Email/Password sign-in is not enabled yet in Firebase Console (Authentication → Sign-in method). Enable Email/Password there or continue with Google above.';
  }
  if (code.includes('email-already-in-use')) {
    return 'An account with this email already exists. Switch to Sign In above.';
  }
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
    return 'Incorrect email or password. Please check and try again.';
  }
  if (code.includes('weak-password')) {
    return 'Choose a password with at least 6 characters.';
  }
  if (code.includes('invalid-email')) {
    return 'Enter a valid email address.';
  }
  return msg || 'Authentication failed. Please try again.';
}

export function AuthCardContent({
  initialMode = 'signin',
  onSuccess,
}: {
  initialMode?: 'signin' | 'signup';
  onSuccess?: () => void;
}) {
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [resetSent, setResetSent] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleAuth = async () => {
    setErrorMsg(null);
    setResetSent(null);
    setLoadingGoogle(true);
    try {
      await signInWithGoogle();
      onSuccess?.();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResetSent(null);
    if (!email.trim() || !password) {
      setErrorMsg('Enter both your email address and password.');
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    setLoadingEmail(true);
    try {
      if (mode === 'signup') {
        await signUpWithEmail(email, password, ownerName);
      } else {
        await signInWithEmail(email, password);
      }
      onSuccess?.();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoadingEmail(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg(null);
    setResetSent(null);
    if (!email.trim()) {
      setErrorMsg('Enter your email address first so we can send a reset link.');
      return;
    }
    setLoadingEmail(true);
    try {
      await resetPasswordWithEmail(email);
      setResetSent(`Password reset link sent to ${email.trim()}.`);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoadingEmail(false);
    }
  };

  const busy = loadingGoogle || loadingEmail;

  return (
    <div className="space-y-5">
      {/* 1. Google Sign-In First (with Official Multi-Color Google Icon) */}
      <button
        type="button"
        disabled={busy}
        onClick={() => void handleGoogleAuth()}
        className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-semibold flex items-center justify-center gap-3 transition-colors disabled:opacity-60 shadow-xs"
      >
        {loadingGoogle ? (
          <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8]" />
        ) : (
          <GoogleLogoIcon className="w-5 h-5 shrink-0" />
        )}
        <span>Continue with Google</span>
      </button>

      {/* Clean Divider */}
      <div className="relative flex items-center">
        <div className="flex-1 border-t border-slate-200" />
        <span className="px-3 text-xs font-medium text-slate-400">or continue with email</span>
        <div className="flex-1 border-t border-slate-200" />
      </div>

      {/* Mode Switch */}
      <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F4F6F9] border border-slate-200/70">
        <button
          type="button"
          onClick={() => {
            setMode('signin');
            setErrorMsg(null);
            setResetSent(null);
          }}
          className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
            mode === 'signin'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('signup');
            setErrorMsg(null);
            setResetSent(null);
          }}
          className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
            mode === 'signup'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Create Account
        </button>
      </div>

      {/* Email & Password Form */}
      <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3.5">
        {mode === 'signup' && (
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Your Full Name
            </label>
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="e.g., Grace Namukasa"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            Email Address
          </label>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="owner@yourbusiness.com"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-semibold text-slate-600">Password</label>
            {mode === 'signin' && (
              <button
                type="button"
                onClick={() => void handleForgotPassword()}
                className="text-xs font-medium text-[#1D4ED8] hover:underline"
              >
                Forgot password?
              </button>
            )}
          </div>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 pl-3.5 pr-11 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {errorMsg && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5 leading-relaxed">
            {errorMsg}
          </p>
        )}

        {resetSent && (
          <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 leading-relaxed">
            {resetSent}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
        >
          {loadingEmail ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Mail className="w-4 h-4" />
          )}
          <span>{mode === 'signup' ? 'Create Account with Email' : 'Sign In with Email'}</span>
        </button>
      </form>
    </div>
  );
}

export function AuthDialog({
  open,
  initialMode = 'signin',
  onClose,
  onSuccess,
}: AuthDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to KAGUA DESK"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#1D4ED8]">KAGUA DESK Account</p>
            <h2 className="font-display text-xl font-bold text-slate-900 mt-0.5">
              Sign in or create your workspace
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              New accounts complete a quick business setup before entering the ledger.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <AuthCardContent initialMode={initialMode} onSuccess={onSuccess} />
      </div>
    </div>
  );
}
