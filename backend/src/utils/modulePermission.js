const MODULE_PERMISSIONS = {
  INVENTORY: 'INVENTORY',
  EXPENSES: 'EXPENSES',
  BOTH: 'BOTH',
};

const normalizeModulePermission = (value, role) => {
  const normalizedRole = String(role || '').toUpperCase();
  if (normalizedRole === 'CEO') {
    return MODULE_PERMISSIONS.BOTH;
  }

  const normalizedValue = String(value || '').toUpperCase();
  if (Object.values(MODULE_PERMISSIONS).includes(normalizedValue)) {
    return normalizedValue;
  }

  return MODULE_PERMISSIONS.INVENTORY;
};

const hasInventoryAccess = (modulePermission, role) => {
  const normalized = normalizeModulePermission(modulePermission, role);
  return normalized === MODULE_PERMISSIONS.INVENTORY || normalized === MODULE_PERMISSIONS.BOTH;
};

const hasExpensesAccess = (modulePermission, role) => {
  const normalized = normalizeModulePermission(modulePermission, role);
  return normalized === MODULE_PERMISSIONS.EXPENSES || normalized === MODULE_PERMISSIONS.BOTH;
};

const mergePermission = (existingPermission, requestedPermission, role) => {
  const current = normalizeModulePermission(existingPermission, role);
  const requested = normalizeModulePermission(requestedPermission, role);

  if (current === MODULE_PERMISSIONS.BOTH || requested === MODULE_PERMISSIONS.BOTH) {
    return MODULE_PERMISSIONS.BOTH;
  }

  if (current !== requested) {
    return MODULE_PERMISSIONS.BOTH;
  }

  return current;
};

module.exports = {
  MODULE_PERMISSIONS,
  normalizeModulePermission,
  hasInventoryAccess,
  hasExpensesAccess,
  mergePermission,
};
