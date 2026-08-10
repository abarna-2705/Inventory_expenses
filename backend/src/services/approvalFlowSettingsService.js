const { ApprovalFlowSetting } = require('../models');

const MODULES = ['Advance', 'Travel', 'Accommodation', 'Expense'];

const DEFAULT_SETTINGS = {
  Advance: { ceoApprovalEnabled: true, ceoAmountThreshold: 0.0 },
  Travel: { ceoApprovalEnabled: true, ceoAmountThreshold: 0.0 },
  Accommodation: { ceoApprovalEnabled: true, ceoAmountThreshold: 0.0 },
  Expense: { ceoApprovalEnabled: true, ceoAmountThreshold: 0.0 },
};

const ensureDefaultSettings = async () => {
  const existing = await ApprovalFlowSetting.findAll();
  const existingModules = existing.map(item => item.module);
  const missingModules = MODULES.filter(module => !existingModules.includes(module));

  if (missingModules.length) {
    const defaults = missingModules.map((module) => ({
      module,
      ceoApprovalEnabled: DEFAULT_SETTINGS[module].ceoApprovalEnabled,
      ceoAmountThreshold: DEFAULT_SETTINGS[module].ceoAmountThreshold,
      createdBy: null,
      updatedBy: null,
    }));
    await ApprovalFlowSetting.bulkCreate(defaults);
  }
};

const getApprovalFlowSettings = async () => {
  await ensureDefaultSettings();
  return ApprovalFlowSetting.findAll({ order: [['module', 'ASC']] });
};

const getApprovalFlowSetting = async (module) => {
  if (!MODULES.includes(module)) {
    throw new Error(`Unsupported module: ${module}`);
  }

  let setting = await ApprovalFlowSetting.findOne({ where: { module } });
  if (!setting) {
    setting = await ApprovalFlowSetting.create({
      module,
      ceoApprovalEnabled: DEFAULT_SETTINGS[module].ceoApprovalEnabled,
      ceoAmountThreshold: DEFAULT_SETTINGS[module].ceoAmountThreshold,
      createdBy: null,
      updatedBy: null,
    });
  }

  return setting;
};

const updateApprovalFlowSetting = async (module, updates, userId) => {
  if (!MODULES.includes(module)) {
    throw new Error(`Unsupported module: ${module}`);
  }

  const setting = await getApprovalFlowSetting(module);
  const payload = {
    ceoApprovalEnabled: typeof updates.ceoApprovalEnabled === 'boolean' ? updates.ceoApprovalEnabled : setting.ceoApprovalEnabled,
    ceoAmountThreshold: updates.ceoAmountThreshold !== undefined && updates.ceoAmountThreshold !== null
      ? Number(updates.ceoAmountThreshold)
      : setting.ceoAmountThreshold,
    updatedBy: userId || setting.updatedBy,
  };

  await setting.update(payload);
  return setting;
};

const requiresCeoApproval = async (module, amount = 0) => {
  if (!MODULES.includes(module)) {
    throw new Error(`Unsupported module: ${module}`);
  }

  const setting = await getApprovalFlowSetting(module);
  if (!setting.ceoApprovalEnabled) {
    return false;
  }

  const threshold = Number(setting.ceoAmountThreshold) || 0;
  return Number(amount || 0) >= threshold;
};

module.exports = {
  MODULES,
  getApprovalFlowSettings,
  getApprovalFlowSetting,
  updateApprovalFlowSetting,
  requiresCeoApproval,
};
