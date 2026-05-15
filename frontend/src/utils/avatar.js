export const getInitials = (firstName = '', lastName = '') => {
  const full = `${firstName || ''} ${lastName || ''}`.trim();
  if (!full) return 'U';

  const parts = full.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
};
