export const MODULE_PERMISSIONS = {
  INVENTORY: 'INVENTORY',
  EXPENSES: 'EXPENSES',
  BOTH: 'BOTH',
};

const ACCOUNTS_KEYWORDS = ['accounts', 'account', 'finance', 'account & finance', 'accounts department', 'accounting'];

const isLegacyExpenseDefaultUser = (user) => {
  const role = String(user?.role || '').toUpperCase();
  const dept = String(user?.department || '').toLowerCase();
  if (role === 'CEO') return true;

  return role === 'ADMIN' || (role === 'MANAGER' && ACCOUNTS_KEYWORDS.some((key) => dept.includes(key)));
};

export const normalizeModulePermission = (user) => {
  if (!user) return MODULE_PERMISSIONS.INVENTORY;

  const raw = String(user.modulePermission || '').toUpperCase();
  if (Object.values(MODULE_PERMISSIONS).includes(raw)) {
    return raw;
  }

  if (isLegacyExpenseDefaultUser(user)) {
    return MODULE_PERMISSIONS.BOTH;
  }

  return MODULE_PERMISSIONS.INVENTORY;
};

export const canAccessInventory = (user) => {
  const permission = normalizeModulePermission(user);
  return permission === MODULE_PERMISSIONS.INVENTORY || permission === MODULE_PERMISSIONS.BOTH;
};

export const canAccessExpenses = (user) => {
  const permission = normalizeModulePermission(user);
  return permission === MODULE_PERMISSIONS.EXPENSES || permission === MODULE_PERMISSIONS.BOTH;
};

export const getMissingModuleForRequest = (user, currentModule) => {
  const normalizedCurrent = String(currentModule || '').toUpperCase();
  if (normalizedCurrent === MODULE_PERMISSIONS.EXPENSES) {
    return MODULE_PERMISSIONS.INVENTORY;
  }
  return MODULE_PERMISSIONS.EXPENSES;
};
