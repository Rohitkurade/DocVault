import React, { useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  FolderLock,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AuthPage({
  mode,
  onSwitchMode,
  onSubmitAuth,
  sessionNotice,
}) {
  const isRegister = mode === 'register';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleModeChange = (nextMode) => {
    setError('');
    setPassword('');
    setConfirmPassword('');
    onSwitchMode(nextMode);
  };

  const validateForm = () => {
    const trimmedEmail = email.trim();
    if (isRegister) {
      const trimmedName = name.trim();
      if (trimmedName.length < 2 || trimmedName.length > 80) {
        return 'Full name must be between 2 and 80 characters.';
      }
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      return 'Please enter a valid email address.';
    }

    if (password.length < 8) {
      return 'Password must be at least 8 characters long.';
    }

    if (isRegister && password !== confirmPassword) {
      return 'Passwords do not match.';
    }

    return '';
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      await onSubmitAuth(mode, {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
    } catch (err) {
      setError(err?.message || 'Authentication failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="app-viewport">
      <div className="app-shell">
        <header className="dv-header">
          <div className="dv-topbar">
            <div className="dv-brand">
              <span className="dv-logo-badge">
                <FolderLock size={17} strokeWidth={2} />
              </span>
              <span className="dv-brand-name">DocVault</span>
            </div>
          </div>

          <div className="dv-greeting-block" style={{ marginBottom: '4px' }}>
            <h1 className="dv-greeting-title">
              {isRegister ? 'Create your account' : 'Welcome back'}
            </h1>
            <p className="dv-greeting-subtitle">
              Your documents, organized and secure.
            </p>
          </div>
        </header>

        <main className="dv-main dv-auth-main">
          {sessionNotice && (
            <div className="dv-prototype-notice" style={{ marginBottom: '14px' }}>
              <Lock size={14} />
              <span>{sessionNotice}</span>
            </div>
          )}

          <div className="dv-auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={!isRegister}
              className={`dv-auth-tab ${!isRegister ? 'is-active' : ''}`}
              onClick={() => handleModeChange('login')}
              disabled={isSubmitting}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRegister}
              className={`dv-auth-tab ${isRegister ? 'is-active' : ''}`}
              onClick={() => handleModeChange('register')}
              disabled={isSubmitting}
            >
              Create Account
            </button>
          </div>

          <form className="dv-auth-card" onSubmit={handleSubmit} noValidate>
            {isRegister && (
              <div className="dv-field">
                <label className="dv-label" htmlFor="auth-name">
                  Full name
                </label>
                <div className="dv-auth-input-wrap">
                  <User size={15} className="dv-auth-input-icon" />
                  <input
                    id="auth-name"
                    type="text"
                    className="dv-input dv-input-with-icon"
                    placeholder="Rohit Kurade"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError('');
                    }}
                    disabled={isSubmitting}
                    autoComplete="name"
                    required
                  />
                </div>
              </div>
            )}

            <div className="dv-field">
              <label className="dv-label" htmlFor="auth-email">
                Email address
              </label>
              <div className="dv-auth-input-wrap">
                <Mail size={15} className="dv-auth-input-icon" />
                <input
                  id="auth-email"
                  type="email"
                  className="dv-input dv-input-with-icon"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  disabled={isSubmitting}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="dv-field">
              <label className="dv-label" htmlFor="auth-password">
                Password
              </label>
              <div className="dv-auth-input-wrap">
                <Lock size={15} className="dv-auth-input-icon" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  className="dv-input dv-input-with-icon dv-input-with-toggle"
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  disabled={isSubmitting}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  required
                />
                <button
                  type="button"
                  className="dv-password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {isRegister && (
              <div className="dv-field">
                <label className="dv-label" htmlFor="auth-confirm-password">
                  Confirm password
                </label>
                <div className="dv-auth-input-wrap">
                  <Lock size={15} className="dv-auth-input-icon" />
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    className="dv-input dv-input-with-icon"
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (error) setError('');
                    }}
                    disabled={isSubmitting}
                    autoComplete="new-password"
                    required
                  />
                </div>
              </div>
            )}

            {error && (
              <div
                className="dv-error-banner"
                role="alert"
                style={{ marginBottom: '12px' }}
              >
                <AlertCircle size={15} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="dv-btn-primary dv-auth-submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <Loader2 size={15} className="dv-spin" />
                  {isRegister ? 'Creating account...' : 'Signing in...'}
                </span>
              ) : isRegister ? (
                'Create Account'
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          <p className="dv-auth-switch-copy">
            {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              type="button"
              className="dv-filter-reset"
              onClick={() =>
                handleModeChange(isRegister ? 'login' : 'register')
              }
              disabled={isSubmitting}
            >
              {isRegister ? 'Sign in' : 'Create one'}
            </button>
          </p>

          <p className="dv-storage-footnote">
            Authenticated via Express + MongoDB HttpOnly cookies. Document files
            remain in local browser IndexedDB prototype storage.
          </p>
        </main>
      </div>
    </div>
  );
}
