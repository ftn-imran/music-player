import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Disc3,
  MailCheck,
  KeyRound,
  ArrowLeft,
  Loader2,
  Clock,
  X,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractClientError } from '../services/api';
import {
  validateFullNameClient,
  validateAllowedEmailClient,
  validatePasswordClient,
} from '../utils/validators';
import LegalModal from '../components/ui/LegalModal';

const formatCountdown = (seconds) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
};

export default function Auth() {
  const [mode, setMode] = useState('login');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState('terms');

  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const otpRefs = useRef([]);
  const focusTimerRef = useRef(null);

  const [resendTimer, setResendTimer] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  const {
    user,
    loading: authLoading,
    login,
    register,
    verifySignupOtp,
    resendOtp,
    forgotPassword,
    resetPassword,
  } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (!authLoading && user) {
      navigate('/', { replace: true });
    }
  }, [authLoading, user, navigate]);

  useEffect(() => {
    return () => {
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const interval = setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendTimer]);

  const resetOtpBoxes = () => {
    setOtpDigits(['', '', '', '', '', '']);
    if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
    focusTimerRef.current = setTimeout(() => otpRefs.current[0]?.focus(), 60);
  };

  const startOtpFlow = (nextMode) => {
    setMode(nextMode);
    setResendTimer(60);
    resetOtpBoxes();
  };

  const handleOtpChange = (index, value) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const updated = [...otpDigits];
    updated[index] = digit;
    setOtpDigits(updated);
    if (digit && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      otpRefs.current[index + 1]?.focus();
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

  const handleLogin = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(email.trim().toLowerCase(), password);
      showToast('Welcome back to SonicWave!', 'success');
      navigate('/');
    } catch (err) {
      if (err.response?.data?.requiresOtp) {
        showToast(err.response.data.message, 'info');
        startOtpFlow('verify-otp');
      } else {
        showToast(extractClientError(err, 'Invalid email or password.'), 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();

    const nameErr = validateFullNameClient(name);
    if (nameErr) return showToast(nameErr, 'error');

    const emailErr = validateAllowedEmailClient(email);
    if (emailErr) return showToast(emailErr, 'error');

    const passErr = validatePasswordClient(password);
    if (passErr) return showToast(passErr, 'error');

    if (!acceptedTerms) {
      return showToast(
        'Please accept the Terms of Use and Privacy Policy to continue.',
        'error'
      );
    }

    setSubmitting(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const res = await register(name.trim(), normalizedEmail, password);
      setEmail(normalizedEmail);
      showToast(
        res.message || 'Verification OTP has been sent to your email',
        'info'
      );
      startOtpFlow('verify-otp');
    } catch (err) {
      showToast(
        extractClientError(err, 'Unable to complete registration.'),
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySignupOtp = async (e) => {
    e.preventDefault();
    if (combinedOtp.length !== 6) return;
    setSubmitting(true);
    try {
      await verifySignupOtp(email.trim().toLowerCase(), combinedOtp);
      showToast('Account verified and activated!', 'success');
      navigate('/');
    } catch (err) {
      showToast(extractClientError(err, 'Invalid OTP code.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const res = await forgotPassword(normalizedEmail);
      setEmail(normalizedEmail);
      showToast(
        res.message || 'Password reset OTP has been sent to your email',
        'info'
      );
      startOtpFlow('reset');
    } catch (err) {
      showToast(
        extractClientError(err, 'Could not send reset code.'),
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    const passErr = validatePasswordClient(newPassword);
    if (passErr) return showToast(passErr, 'error');
    if (combinedOtp.length !== 6) return;

    setSubmitting(true);
    try {
      const res = await resetPassword(
        email.trim().toLowerCase(),
        combinedOtp,
        newPassword
      );
      showToast(
        res.message || 'Password reset successful! Please sign in.',
        'success'
      );
      setPassword('');
      setNewPassword('');
      setMode('login');
    } catch (err) {
      showToast(extractClientError(err, 'Password reset failed.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async (purpose) => {
    if (resendTimer > 0 || resending) return;
    setResending(true);
    try {
      const res = await resendOtp(email.trim().toLowerCase(), purpose);
      showToast(
        res.message || 'A new 6-digit OTP has been sent to your email',
        'info'
      );
      setResendTimer(60);
      resetOtpBoxes();
    } catch (err) {
      showToast(extractClientError(err, 'Failed to resend OTP.'), 'error');
    } finally {
      setResending(false);
    }
  };

  const renderSixBoxOtp = () => (
    <div className="space-y-2">
      <label className="block text-xs text-white/75 text-center">
        Enter 6-Digit Verification Code
      </label>
      <div
        onPaste={handleOtpPaste}
        className="grid grid-cols-6 gap-2 sm:gap-2.5 max-w-xs mx-auto"
      >
        {otpDigits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => (otpRefs.current[idx] = el)}
            type="text"
            inputMode="numeric"
            maxLength={1}
            value={digit}
            onChange={(e) => handleOtpChange(idx, e.target.value)}
            onKeyDown={(e) => handleOtpKeyDown(idx, e)}
            className="w-full aspect-square rounded-xl bg-[#081b29] border border-[#007577] focus:border-[#8bd377] focus:ring-2 focus:ring-[#8bd377]/40 text-center text-lg sm:text-xl font-bold text-[#f9f871] focus:outline-none transition"
          />
        ))}
      </div>
    </div>
  );

  return (
    <div className="min-h-[78dvh] flex items-center justify-center p-3 sm:p-4 animate-page-enter">
      <div className="relative w-full max-w-md rounded-3xl bg-[#004558] border border-[#007577] p-6 sm:p-8 shadow-2xl">
        <button
          type="button"
          onClick={() => navigate('/')}
          aria-label="Close authentication"
          className="absolute top-4 right-4 p-2 rounded-full text-white/70 hover:text-[#f9f871] hover:bg-[#007577] transition"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl sw-brand-gradient flex items-center justify-center text-[#081b29] mb-3 shadow-lg">
            {mode === 'verify-otp' ? (
              <MailCheck className="w-6 h-6" />
            ) : mode === 'forgot' || mode === 'reset' ? (
              <KeyRound className="w-6 h-6" />
            ) : (
              <Disc3 className="w-7 h-7 animate-spin-slow" />
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            {mode === 'login' && 'Welcome Back'}
            {mode === 'register' && 'Create Account'}
            {mode === 'verify-otp' && 'Verify Your Email'}
            {mode === 'forgot' && 'Forgot Password'}
            {mode === 'reset' && 'Reset Password'}
          </h2>
          <p className="text-xs text-white/70 mt-1">
            {mode === 'verify-otp'
              ? `We sent a 6-digit code to ${email}`
              : mode === 'forgot'
              ? 'Enter your email to receive a 6-digit reset code'
              : mode === 'reset'
              ? `Enter the 6-digit OTP sent to ${email}`
              : 'High-fidelity music streaming on SonicWave'}
          </p>
        </div>

        {/* SIGN IN */}
        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs text-white/80 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="w-full px-4 py-2.5 rounded-xl bg-[#081b29] border border-[#007577] text-sm text-white placeholder-white/45 focus:outline-none focus:ring-2 focus:ring-[#8bd377] transition"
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
                  className="w-full pl-4 pr-11 py-2.5 rounded-xl bg-[#081b29] border border-[#007577] text-sm text-white placeholder-white/45 focus:outline-none focus:ring-2 focus:ring-[#8bd377] transition"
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
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#24a67f] hover:bg-[#8bd377] text-[#081b29] font-bold text-sm transition active:scale-[0.99] flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
            </button>

            <p className="text-center text-xs text-white/70 pt-2">
              Don't have an account?{' '}
              <button
                type="button"
                onClick={() => setMode('register')}
                className="text-[#f9f871] font-semibold hover:underline"
              >
                Sign Up
              </button>
            </p>
          </form>
        )}

        {/* SIGN UP */}
        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-xs text-white/80 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Imran Ali"
                className="w-full px-4 py-2.5 rounded-xl bg-[#081b29] border border-[#007577] text-sm text-white placeholder-white/45 focus:outline-none focus:ring-2 focus:ring-[#8bd377]"
              />
              <p className="text-[11px] text-white/55 mt-1">
                Min 5 alphabetic characters (A-Z, a-z, spaces)
              </p>
            </div>

            <div>
              <label className="block text-xs text-white/80 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="w-full px-4 py-2.5 rounded-xl bg-[#081b29] border border-[#007577] text-sm text-white placeholder-white/45 focus:outline-none focus:ring-2 focus:ring-[#8bd377]"
              />
              <p className="text-[11px] text-white/55 mt-1">
                Gmail, Outlook, Hotmail, Live, iCloud, or Yahoo
              </p>
            </div>

            <div>
              <label className="block text-xs text-white/80 mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={5}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 5 characters"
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
            </div>

            <label className="flex items-start gap-2.5 text-xs text-white/80 cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded accent-[#24a67f] cursor-pointer flex-shrink-0"
              />
              <span className="leading-snug">
                I agree to the{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setLegalTab('terms');
                    setLegalModalOpen(true);
                  }}
                  className="text-[#f9f871] font-semibold hover:underline"
                >
                  Terms of Use
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setLegalTab('privacy');
                    setLegalModalOpen(true);
                  }}
                  className="text-[#f9f871] font-semibold hover:underline"
                >
                  Privacy Policy
                </button>
                .
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#24a67f] hover:bg-[#8bd377] text-[#081b29] font-bold text-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? 'Sending OTP...' : 'Sign Up'}</span>
            </button>

            <p className="text-center text-xs text-white/70 pt-2">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => setMode('login')}
                className="text-[#f9f871] font-semibold hover:underline"
              >
                Sign In
              </button>
            </p>
          </form>
        )}

        {/* VERIFY SIGNUP OTP */}
        {mode === 'verify-otp' && (
          <form onSubmit={handleVerifySignupOtp} className="space-y-5">
            {renderSixBoxOtp()}
            <button
              type="submit"
              disabled={submitting || combinedOtp.length !== 6}
              className="w-full py-3 rounded-xl bg-[#24a67f] hover:bg-[#8bd377] text-[#081b29] font-bold text-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? 'Verifying...' : 'Verify & Activate'}</span>
            </button>

            <div className="flex items-center justify-between text-xs text-white/70 pt-1">
              <button
                type="button"
                onClick={() => setMode('register')}
                className="inline-flex items-center gap-1 hover:text-white"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Change Email
              </button>
              <button
                type="button"
                disabled={resendTimer > 0 || resending}
                onClick={() => handleResend('signup')}
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  resendTimer > 0
                    ? 'text-white/45 cursor-not-allowed'
                    : 'text-[#f9f871] hover:underline'
                }`}
              >
                {resendTimer > 0 ? (
                  <>
                    <Clock className="w-3.5 h-3.5" />
                    <span>Resend in {formatCountdown(resendTimer)}</span>
                  </>
                ) : (
                  <span>Resend OTP</span>
                )}
              </button>
            </div>
          </form>
        )}

        {/* FORGOT PASSWORD */}
        {mode === 'forgot' && (
          <form onSubmit={handleForgotPassword} className="space-y-4">
            <div>
              <label className="block text-xs text-white/80 mb-1">
                Registered Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="w-full px-4 py-2.5 rounded-xl bg-[#081b29] border border-[#007577] text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#8bd377]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#24a67f] hover:bg-[#8bd377] text-[#081b29] font-bold text-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? 'Sending OTP...' : 'Send Reset OTP'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMode('login')}
              className="w-full py-2 text-xs text-white/70 hover:text-white flex items-center justify-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
            </button>
          </form>
        )}

        {/* RESET PASSWORD */}
        {mode === 'reset' && (
          <form onSubmit={handleResetPassword} className="space-y-5">
            {renderSixBoxOtp()}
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
              disabled={submitting || combinedOtp.length !== 6}
              className="w-full py-3 rounded-xl bg-[#24a67f] hover:bg-[#8bd377] text-[#081b29] font-bold text-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? 'Resetting...' : 'Reset Password'}</span>
            </button>

            <div className="flex items-center justify-between text-xs text-white/70 pt-1">
              <button
                type="button"
                onClick={() => setMode('login')}
                className="inline-flex items-center gap-1 hover:text-white"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
              </button>
              <button
                type="button"
                disabled={resendTimer > 0 || resending}
                onClick={() => handleResend('reset')}
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  resendTimer > 0
                    ? 'text-white/45 cursor-not-allowed'
                    : 'text-[#f9f871] hover:underline'
                }`}
              >
                {resendTimer > 0 ? (
                  <>
                    <Clock className="w-3.5 h-3.5" />
                    <span>Resend in {formatCountdown(resendTimer)}</span>
                  </>
                ) : (
                  <span>Resend OTP</span>
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      <LegalModal
        isOpen={legalModalOpen}
        initialTab={legalTab}
        onClose={() => setLegalModalOpen(false)}
      />
    </div>
  );
}