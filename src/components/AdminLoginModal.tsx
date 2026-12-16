import { FormEvent, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { labAudio } from '../utils/audio';
import { AdminActionResult, AdminAuthErrorCode } from '../hooks/useAdminSession';

interface AdminLoginModalProps {
  open: boolean;
  needsBootstrap?: boolean;
  onClose: () => void;
  onLogin: (username: string, password: string) => Promise<AdminActionResult>;
  onBootstrap?: (
    username: string,
    password: string
  ) => Promise<AdminActionResult>;
}

export function AdminLoginModal({
  open,
  needsBootstrap = false,
  onClose,
  onLogin,
  onBootstrap,
}: AdminLoginModalProps) {
  const { t } = useI18n();
  const isSetupMode = Boolean(needsBootstrap && onBootstrap);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorCode, setErrorCode] = useState<AdminAuthErrorCode | null>(null);

  useEffect(() => {
    if (!open) {
      setUsername('');
      setPassword('');
      setShowPassword(false);
      setErrorCode(null);
      setSubmitting(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  const getErrorMessage = (code: AdminAuthErrorCode): string => {
    switch (code) {
      case 'too_many_attempts':
        return t('admin.rateLimited');
      case 'invalid_input':
        return t('admin.invalidSetupInput');
      case 'network_error':
        return t('admin.networkError');
      case 'already_claimed':
      case 'bootstrap_disabled':
      case 'invalid_credentials':
      default:
        return t('admin.invalidCredentials');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorCode(null);
    setSubmitting(true);

    const result = isSetupMode
      ? await onBootstrap!(username, password)
      : await onLogin(username, password);

    setSubmitting(false);

    if (result.ok) {
      labAudio.playQuizChime(true);
      onClose();
    } else {
      labAudio.playFailureTone();
      setErrorCode(result.error ?? 'invalid_credentials');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="admin-login-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-login-title"
          data-testid="admin-login-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={() => {
            if (!submitting) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-md"
        >
          <motion.div
            key="admin-login-card"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="tactile-card w-full max-w-md rounded-2xl bg-[#FFFDF9] border-2 border-slate-200 border-b-4 shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 pt-5 pb-4 border-b border-slate-200 bg-gradient-to-br from-emerald-50/80 via-[#FFFDF9] to-violet-50/70 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 border-2 border-emerald-700 border-b-4 text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="admin-login-title"
                    className="text-base sm:text-lg font-extrabold text-slate-900 leading-tight"
                  >
                    {isSetupMode
                      ? t('admin.modalTitleSetup')
                      : t('admin.modalTitleLogin')}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {isSetupMode
                      ? t('admin.modalSubtitleSetup')
                      : t('admin.modalSubtitleLogin')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                data-testid="admin-modal-close-btn"
                onClick={() => {
                  labAudio.playClick();
                  onClose();
                }}
                aria-label={t('admin.closeAria')}
                className="w-8 h-8 rounded-xl bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 flex items-center justify-center shrink-0 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {errorCode && (
                <div
                  role="alert"
                  data-testid="admin-login-error"
                  className="rounded-xl bg-rose-50 border-2 border-rose-200 px-3.5 py-2.5 flex items-center gap-2.5 text-xs sm:text-sm font-bold text-rose-800"
                >
                  <AlertCircle
                    className="w-4 h-4 text-rose-600 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{getErrorMessage(errorCode)}</span>
                </div>
              )}

              {/* Username Field */}
              <div>
                <label
                  htmlFor="admin-username-input"
                  className="block text-xs font-extrabold text-slate-700 mb-1.5"
                >
                  {t('admin.usernameLabel')}
                </label>
                <div className="relative">
                  <User
                    className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-username-input"
                    data-testid="admin-username-input"
                    type="text"
                    autoComplete="username"
                    autoFocus
                    required
                    maxLength={64}
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (errorCode) setErrorCode(null);
                    }}
                    placeholder={t('admin.usernamePlaceholder')}
                    className="w-full h-11 ps-9 pe-3 rounded-xl bg-white border-2 border-slate-200 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                </div>
              </div>

              {/* Password Field with Show/Hide Eye Toggle */}
              <div>
                <label
                  htmlFor="admin-password-input"
                  className="block text-xs font-extrabold text-slate-700 mb-1.5"
                >
                  {t('admin.passwordLabel')}
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-password-input"
                    data-testid="admin-password-input"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={
                      isSetupMode ? 'new-password' : 'current-password'
                    }
                    required
                    maxLength={128}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorCode) setErrorCode(null);
                    }}
                    placeholder={t('admin.passwordPlaceholder')}
                    className="w-full h-11 ps-9 pe-10 rounded-xl bg-white border-2 border-slate-200 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                  <button
                    type="button"
                    data-testid="admin-password-toggle"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword
                        ? t('admin.hidePasswordAria')
                        : t('admin.showPasswordAria')
                    }
                    className="absolute top-1/2 -translate-y-1/2 end-2.5 w-7 h-7 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 flex items-center justify-center transition-colors"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                data-testid="admin-login-submit"
                disabled={submitting}
                className="tactile-btn w-full py-2.5 px-4 rounded-xl bg-emerald-600 border-emerald-700 text-white hover:bg-emerald-700 disabled:opacity-60 font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>
                  {submitting
                    ? t('admin.submittingBtn')
                    : isSetupMode
                      ? t('admin.setupBtn')
                      : t('admin.loginBtn')}
                </span>
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
