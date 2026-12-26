import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { resetPassword } from '../api/login';

const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

const ResetPasswordPage = () => {
  const { token } = useParams();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const isTokenMissing = !token || token.trim().length < 16;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (isTokenMissing) {
      setError('This password reset link is invalid or incomplete. Please request a new link.');
      return;
    }

    if (!STRONG_PASSWORD_REGEX.test(password)) {
      setError(
        'Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, and one number.'
      );
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter carefully.');
      return;
    }

    setLoading(true);
    try {
      const res = await resetPassword(token.trim(), password);
      setSuccessMessage(
        res.data?.message || 'Password reset successfully! You can now sign in with your new password.'
      );
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'This password reset link is invalid or has expired. Please request a new one.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        backgroundColor: '#f1f5f9',
        padding: '1.25rem'
      }}
    >
      <div className="card" style={{ width: '100%', maxWidth: '440px', padding: '2.25rem 2rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <div
            style={{
              width: '52px',
              height: '52px',
              backgroundColor: successMessage ? '#10b981' : '#2563eb',
              color: '#fff',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.5rem',
              margin: '0 auto 0.75rem'
            }}
          >
            {successMessage ? '✅' : '🔑'}
          </div>
          <h2 style={{ fontSize: '1.45rem', color: 'var(--text-main)', margin: '0 0 0.25rem' }}>
            {successMessage ? 'Password Updated' : 'Create New Password'}
          </h2>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            {successMessage
              ? 'Your admin account credentials have been updated'
              : 'Choose a strong password for your Restaurant Admin account'}
          </span>
        </div>

        {error && (
          <div className="alert-error" style={{ marginBottom: '1.25rem', lineHeight: 1.45 }}>
            {error}
          </div>
        )}

        {isTokenMissing ? (
          <div>
            <div className="alert-error" style={{ marginBottom: '1.25rem' }}>
              Invalid or missing password reset token. Please request a fresh reset link.
            </div>
            <Link
              to="/forgot-password"
              className="btn-primary"
              style={{ width: '100%', padding: '0.75rem', textAlign: 'center', display: 'block' }}
            >
              Request New Reset Link
            </Link>
          </div>
        ) : successMessage ? (
          <div>
            <div className="alert-success" style={{ marginBottom: '1.25rem', lineHeight: 1.5 }}>
              {successMessage}
            </div>
            <Link
              to="/login"
              className="btn-primary"
              style={{ width: '100%', padding: '0.75rem', textAlign: 'center', display: 'block' }}
            >
              Sign In Now →
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-group" style={{ marginBottom: '0.9rem' }}>
              <label htmlFor="new-password">New Password *</label>
              <input
                id="new-password"
                type={showPasswords ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
              <span style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem', display: 'block' }}>
                Minimum 8 characters with at least 1 uppercase, 1 lowercase, and 1 number.
              </span>
            </div>

            <div className="form-group" style={{ marginBottom: '0.85rem' }}>
              <label htmlFor="confirm-password">Confirm New Password *</label>
              <input
                id="confirm-password"
                type={showPasswords ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <div style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <input
                id="show-passwords"
                type="checkbox"
                checked={showPasswords}
                onChange={(e) => setShowPasswords(e.target.checked)}
                style={{ width: 'auto', margin: 0 }}
              />
              <label htmlFor="show-passwords" style={{ fontSize: '0.82rem', color: '#475569', margin: 0, cursor: 'pointer' }}>
                Show passwords
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary"
              style={{ width: '100%', padding: '0.75rem', marginBottom: '1.15rem' }}
            >
              {loading ? 'Updating Password...' : 'Reset Password'}
            </button>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem' }}>
              <Link to="/forgot-password" style={{ color: '#64748b', fontWeight: '500' }}>
                Request new link
              </Link>
              <Link to="/login" style={{ color: 'var(--primary)', fontWeight: '600' }}>
                ← Back to Sign In
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default ResetPasswordPage;
