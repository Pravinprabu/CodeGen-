import { useState } from 'react';

export default function AuthScreen({ notice, onLogin, onRegister }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isRegister = mode === 'register';

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const trimmedEmail = email.trim().toLowerCase();
    if (isRegister && !name.trim()) {
      setError('Enter your name to create an account.');
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }
    if (isRegister && password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = isRegister
        ? await onRegister({ name: name.trim(), email: trimmedEmail, password })
        : await onLogin({ email: trimmedEmail, password });
      if (!result?.ok) {
        setError(result?.error || 'Authentication failed. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="auth-wrapper" aria-labelledby="auth-heading">
      <div className="card auth-card">
        <div className="auth-header">
          <h2 id="auth-heading">
            {isRegister ? 'Create your account' : 'Welcome back'}
          </h2>
          <p className="card-subtitle">
            {isRegister
              ? 'Sign up to keep your own private groups and expenses.'
              : 'Log in to view and manage your private groups.'}
          </p>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={!isRegister}
            className={`auth-tab ${!isRegister ? 'is-active' : ''}`}
            onClick={() => switchMode('login')}
            disabled={isSubmitting}
          >
            Log in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isRegister}
            className={`auth-tab ${isRegister ? 'is-active' : ''}`}
            onClick={() => switchMode('register')}
            disabled={isSubmitting}
          >
            Register
          </button>
        </div>

        {notice && (
          <p className="info-banner" role="status">
            {notice}
          </p>
        )}

        <form className="expense-form" onSubmit={handleSubmit} noValidate>
          {isRegister && (
            <div className="field">
              <label htmlFor="auth-name">Full name</label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                maxLength={40}
                value={name}
                disabled={isSubmitting}
                placeholder="e.g. Pravin"
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError('');
                }}
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              disabled={isSubmitting}
              placeholder="you@example.com"
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              value={password}
              disabled={isSubmitting}
              placeholder={isRegister ? 'At least 6 characters' : 'Enter your password'}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError('');
              }}
            />
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn-primary btn-full" disabled={isSubmitting}>
            {isSubmitting
              ? isRegister
                ? 'Creating account...'
                : 'Logging in...'
              : isRegister
                ? 'Create Account'
                : 'Log In'}
          </button>
        </form>

        <p className="auth-switch-hint">
          {isRegister ? 'Already have an account? ' : "Don't have an account yet? "}
          <button
            type="button"
            className="link-button"
            onClick={() => switchMode(isRegister ? 'login' : 'register')}
            disabled={isSubmitting}
          >
            {isRegister ? 'Log in' : 'Create one'}
          </button>
        </p>
      </div>
    </section>
  );
}
