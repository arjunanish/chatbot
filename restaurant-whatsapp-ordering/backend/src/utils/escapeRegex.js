/**
 * Escapes special regular expression characters in user-supplied search strings
 * to prevent ReDoS and unintended regex matching in MongoDB $regex queries.
 */
const escapeRegex = (str = '') => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = escapeRegex;
