import React, { useState, useEffect, useRef } from 'react';
import {
  Radio,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  ArrowLeft,
  Clock,
  ShieldAlert,
  KeyRound,
} from 'lucide-react';
import adminApi, { extractApiError } from '../services/adminApi';
import { useToast } from '../context/ToastContext';

const formatCountdown = (sec) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
};

export default function AdminLogin({ onLoginSuccess }) {
  const { showToast } = useToast();
  // Strictly ONLY Sign In & Forgot/Reset Password modes (No Admin Sign Up)
  const [mode, setMode] = useState('login'); // 'login' | 'forgot' | 'reset'

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const otpRefs = useRef([]);
  const focusTimerRef = useRef(null);
  const [resendTimer, setResendTimer] = useState(0);
  const [rateLimitMsg, setRateLimitMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    return () => {
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = setInterval(
      () => setResendTimer((p) => (p > 0 ? p - 1 : 0)),
      1000
    );
    return () => clearInterval(id);
  }, [resendTimer]);

  const startResetOtpStep = () => {
    setMode('reset');
    setResendTimer(60);
    setOtpDigits(['', '', '', '', '', '']);
    if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
    focusTimerRef.current = setTimeout(() => otpRefs.current[0]?.focus(), 60);
  };

  const handleOtpChange = (index, val) => {
    const d = val.replace(/\D/g, '').slice(-1);
    const updated = [...otpDigits];
    updated[index] = d;
    setOtpDigits(updated);
    if (d && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData('text')
      .replace(/\D/g, '')
      .slice(0, 6);
    if (!pasted) return;
    const updated = ['', '', '', '', '', ''];
    for (let i = 0; i < 6; i++) updated[i] = pasted[i] || '';
    setOtpDigits(updated);
    otpRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const combinedOtp = otpDigits.join('');

  const handleAuthError = (err, fallback) => {
    const msg = extractApiError(err, fallback);
    if (err?.response?.status === 429) {
      setRateLimitMsg(msg);
    }
    showToast(msg, 'error');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setRateLimitMsg('');
    setLoading(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const res = await adminApi.post('/auth/login', {
        email: normalizedEmail,
        password,
        portal: 'admin',
      });
      const { user, accessToken, refreshToken } = res.data.data;

      if (!['admin', 'superadmin'].includes(user.role)) {
        showToast(
          'Access denied: Only the Super Admin or promoted Admins can access this console.',
          'error'
        );
        return;
      }

      localStorage.setItem('adminAccessToken', accessToken);
      if (refreshToken) {
        localStorage.setItem('adminRefreshToken', refreshToken);
      }
      showToast(`Welcome back, ${user.name}!`, 'success');
      onLoginSuccess(user);
    } catch (err) {
      handleAuthError(err, 'Invalid administrator credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setRateLimitMsg('');
    setLoading(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const res = await adminApi.post('/auth/forgot-password', {
        email: normalizedEmail,
      });
      setEmail(normalizedEmail);
      showToast(
        res.data.message || '6-digit reset OTP sent to your email',
        'info'
      );
      startResetOtpStep();
    } catch (err) {
      handleAuthError(err, 'Could not send reset code.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    if (combinedOtp.length !== 6) return;
    if (newPassword.length < 5) {
      showToast('Password must be at least 5 characters long.', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await adminApi.post('/auth/reset-password', {
        email: email.trim().toLowerCase(),
        otp: combinedOtp,
        newPassword,
      });
      showToast(
        res.data.message || 'Password reset successful! Please sign in.',
        'success'
      );
      setPassword('');
      setNewPassword('');
      setMode('login');
    } catch (err) {
      handleAuthError(err, 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendTimer > 0 || resending) return;
    setResending(true);
    try {
      const res = await adminApi.post('/auth/resend-otp', {
        email: email.trim().toLowerCase(),
        purpose: 'reset',
      });
      showToast(res.data.message || 'Fresh 6-digit OTP sent.', 'info');
      setResendTimer(60);
    } catch (err) {
      handleAuthError(err, 'Could not resend OTP.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen w-screen bg-[#081b29] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-[#004558] border border-[#007577] p-6 sm:p-8 shadow-2xl animate-page-enter">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl sw-brand-gradient flex items-center justify-center text-[#081b29] mb-3 shadow-lg">
            {mode === 'login' ? (
              <Radio className="w-6 h-6" />
            ) : (
              <KeyRound className="w-6 h-6" />
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white">
            Sonic<span className="sw-text-gradient">Studio</span> Admin
          </h1>
          <p className="text-xs text-white/70 mt-1">
            {mode === 'login' && 'Authorized Super Admin & Admin Sign In'}
            {mode === 'forgot' && 'Enter your admin email to receive a reset OTP'}
            {mode === 'reset' && `Enter the 6-digit OTP sent to ${email}`}
          </p>
        </div>

        {rateLimitMsg && (
          <div className="mb-4 p-3.5 rounded-2xl bg-[#081b29] border border-[#f9f871] flex items-start gap-2.5 text-xs text-[#f9f871]">
            <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{rateLimitMsg}</span>
          </div>
        )}

        {/* SIGN IN */}
        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs text-white/80 mb-1">
                Administrator Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@gmail.com"
                className="w-full px-4 py-2.5 rounded-xl bg-[#081b29] border border-[#007577] text-sm text-white placeholder-white/45 focus:outline-none focus:ring-2 focus:ring-[#8bd377]"
              />
            </div>

            <div>
              <label className="block text-xs text-white/80 mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-4 pr-11 py-2.5 rounded-xl bg-[#081b29] border border-[#007577] text-sm text-white placeholder-white/45 focus:outline-none focus:ring-2 focus:ring-[#8bd377]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/65 hover:text-[#8bd377]"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              <div className="flex justify-end mt-1.5">
                <button
                  type="button"
                  onClick={() => setMode('forgot')}
                  className="text-xs text-[#f9f871] hover:underline font-medium"
                >
                  Forgot Password?
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#24a67f] hover:bg-[#8bd377] text-[#081b29] font-bold text-sm shadow-lg transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
              <span>{loading ? 'Signing In...' : 'Sign In'}</span>
            </button>
          </form>
        )}

        {/* FORGOT PASSWORD */}
        {mode === 'forgot' && (
          <form onSubmit={handleForgot} className="space-y-4">
            <div>
              <label className="block text-xs text-white/80 mb-1">
                Registered Admin Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@gmail.com"
                className="w-full px-4 py-2.5 rounded-xl bg-[#081b29] border border-[#007577] text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#8bd377]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#24a67f] hover:bg-[#8bd377] text-[#081b29] font-bold text-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loading ? 'Sending OTP...' : 'Send Reset OTP'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMode('login')}
              className="w-full py-1.5 text-xs text-white/70 hover:text-white flex items-center justify-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
            </button>
          </form>
        )}

        {/* RESET PASSWORD */}
        {mode === 'reset' && (
          <form onSubmit={handleReset} className="space-y-4">
            <div
              onPaste={handleOtpPaste}
              className="grid grid-cols-6 gap-2 max-w-xs mx-auto"
            >
              {otpDigits.map((d, idx) => (
                <input
                  key={idx}
                  ref={(el) => (otpRefs.current[idx] = el)}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={d}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                  className="w-full aspect-square rounded-xl bg-[#081b29] border border-[#007577] focus:border-[#8bd377] text-center text-lg font-bold text-[#f9f871] focus:outline-none"
                />
              ))}
            </div>

            <div>
              <label className="block text-xs text-white/80 mb-1">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  minLength={5}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 5 characters"
                  className="w-full pl-4 pr-11 py-2.5 rounded-xl bg-[#081b29] border border-[#007577] text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#8bd377]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/65 hover:text-[#8bd377]"
                >
                  {showNewPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || combinedOtp.length !== 6}
              className="w-full py-3 rounded-xl bg-[#24a67f] hover:bg-[#8bd377] text-[#081b29] font-bold text-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loading ? 'Resetting...' : 'Reset Password'}</span>
            </button>

            <div className="flex justify-between text-xs text-white/70 pt-1">
              <button
                type="button"
                onClick={() => setMode('login')}
                className="hover:text-white"
              >
                Back to Sign In
              </button>
              <button
                type="button"
                disabled={resendTimer > 0 || resending}
                onClick={handleResend}
                className={`inline-flex items-center gap-1 font-semibold ${
                  resendTimer > 0 || resending
                    ? 'text-white/45 cursor-not-allowed'
                    : 'text-[#f9f871] hover:underline'
                }`}
              >
                {resending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Clock className="w-3.5 h-3.5" />
                )}
                {resending
                  ? 'Sending...'
                  : resendTimer > 0
                  ? formatCountdown(resendTimer)
                  : 'Resend OTP'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}