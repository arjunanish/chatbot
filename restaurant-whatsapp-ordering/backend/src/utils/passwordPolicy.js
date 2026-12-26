const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

const isStrongPassword = (password) => {
  if (typeof password !== 'string') return false;
  return STRONG_PASSWORD_REGEX.test(password);
};

const PASSWORD_REQUIREMENTS_MSG =
  'Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, and one number.';

module.exports = {
  STRONG_PASSWORD_REGEX,
  isStrongPassword,
  PASSWORD_REQUIREMENTS_MSG
};
