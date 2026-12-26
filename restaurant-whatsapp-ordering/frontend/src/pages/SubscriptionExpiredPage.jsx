import { Link, useLocation } from 'react-router-dom';

const SubscriptionExpiredPage = () => {
  const location = useLocation();
  const stateData = location.state || {};

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '100vh',
      backgroundColor: '#f8fafc',
      padding: '1.5rem'
    }}>
      <div className="card" style={{
        maxWidth: '520px',
        width: '100%',
        textAlign: 'center',
        padding: '2.5rem 2rem',
        borderRadius: '12px',
        boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)'
      }}>
        <div style={{
          width: '64px',
          height: '64px',
          borderRadius: '50%',
          backgroundColor: '#fee2e2',
          color: '#ef4444',
          fontSize: '2rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 1.25rem'
        }}>
          ⚠️
        </div>

        <h2 style={{ fontSize: '1.6rem', color: '#0f172a', marginBottom: '0.75rem', fontWeight: '700' }}>
          Subscription Suspended / Expired
        </h2>

        <p style={{ color: '#64748b', fontSize: '0.95rem', lineHeight: '1.6', marginBottom: '1.5rem' }}>
          {stateData.message || 'Access to your restaurant ordering dashboard has expired or has been paused by the software administrator. Incoming customer WhatsApp orders are also paused.'}
        </p>

        {stateData.restaurantName && (
          <div style={{
            backgroundColor: '#f1f5f9',
            padding: '1rem',
            borderRadius: '8px',
            marginBottom: '1.5rem',
            fontSize: '0.9rem',
            color: '#334155'
          }}>
            <strong>Restaurant:</strong> {stateData.restaurantName}
            {stateData.nextDueDate && (
              <div><strong>Renewal Due:</strong> {new Date(stateData.nextDueDate).toLocaleDateString()}</div>
            )}
          </div>
        )}

        <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '1.5rem', marginTop: '1rem' }}>
          <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '1rem' }}>
            Please contact the system administrator to clear any balance due or reactivate your subscription plan.
          </p>

          <Link
            to="/login"
            className="btn-primary"
            style={{
              display: 'inline-block',
              textDecoration: 'none',
              padding: '0.65rem 1.5rem',
              backgroundColor: '#0f172a'
            }}
          >
            ← Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
};

export default SubscriptionExpiredPage;
