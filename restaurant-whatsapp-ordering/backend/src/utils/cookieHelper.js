const getAuthCookieOptions = (req = null) => {
  const isProd = process.env.NODE_ENV === 'production';
  const isHttps = Boolean(
    req?.secure || req?.headers?.['x-forwarded-proto'] === 'https'
  );
  const useSecureCrossSite = isProd && isHttps;

  return {
    httpOnly: true,
    secure: useSecureCrossSite, // false on http://localhost, true on HTTPS production
    sameSite: useSecureCrossSite ? 'none' : 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  };
};

const setAuthCookie = (res, token, req = null) => {
  res.cookie('token', token, getAuthCookieOptions(req));
};

const clearAuthCookie = (res, req = null) => {
  const { httpOnly, secure, sameSite, path } = getAuthCookieOptions(req);
  res.clearCookie('token', { httpOnly, secure, sameSite, path });
};

module.exports = {
  getAuthCookieOptions,
  setAuthCookie,
  clearAuthCookie
};
