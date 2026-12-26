import { useState } from 'react';
import { Link } from 'react-router-dom';
import { forgotPassword } from '../api/login';

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submittedMessage, setSubmittedMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmittedMessage('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid registered email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await forgotPassword(trimmedEmail);
      setSubmittedMessage(
        res.data?.message || 'If an account exists with this email, a reset link has been sent.'
      );
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to process your request right now. Please try again.'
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
              backgroundColor: '#2563eb',
              color: '#fff',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.5rem',
              margin: '0 auto 0.75rem'
            }}
          >
            🔐
          </div>
          <h2 style={{ fontSize: '1.45rem', color: 'var(--text-main)', margin: '0 0 0.25rem' }}>
            Forgot Password
          </h2>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Enter your registered admin email to receive a password reset link
          </span>
        </div>

        {error && (
          <div className="alert-error" style={{ marginBottom: '1.25rem' }}>
            {error}
          </div>
        )}

        {submittedMessage ? (
          <div>
            <div className="alert-success" style={{ marginBottom: '1.25rem', lineHeight: 1.5 }}>
              <strong>Check your inbox:</strong> {submittedMessage}
            </div>
            <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '1.25rem', lineHeight: 1.5 }}>
              The reset link expires in <strong>15 minutes</strong>. If you don&apos;t see it, please check your spam or junk folder.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <Link
                to="/login"
                className="btn-primary"
                style={{ width: '100%', padding: '0.75rem', textAlign: 'center', display: 'block' }}
              >
                ← Back to Sign In
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSubmittedMessage('');
                  setError('');
                }}
                style={{
                  background: 'none',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  padding: '0.65rem',
                  color: '#475569',
                  fontSize: '0.85rem',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Try Another Email Address
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-group" style={{ marginBottom: '1.25rem' }}>
              <label htmlFor="forgot-email">Registered Email Address</label>
              <input
                id="forgot-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@restaurant.com"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary"
              style={{ width: '100%', padding: '0.75rem', marginBottom: '1.15rem' }}
            >
              {loading ? 'Sending Reset Link...' : 'Send Reset Link'}
            </button>

            <div style={{ textAlign: 'center' }}>
              <Link
                to="/login"
                style={{
                  color: 'var(--primary)',
                  fontSize: '0.85rem',
                  fontWeight: '600'
                }}
              >
                ← Back to Sign In
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
