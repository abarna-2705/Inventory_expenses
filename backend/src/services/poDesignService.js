const { PODesign } = require('../models');

const saveDesign = async (designData) => {
  try {
    const { poId } = designData;
    
    // 1. Save for the specific poId (the "version" for this PO)
    if (poId && poId !== 'global') {
      const [specificDesign, created] = await PODesign.findOrCreate({
        where: { poId: poId, isActive: true },
        defaults: designData,
      });
      if (!created) {
        await specificDesign.update(designData);
      }
    }

    // 2. Always update the 'global' record to be the default for NEW/UNSAVED POs
    const { id, createdAt, updatedAt, ...cleanData } = designData;
    const globalData = { ...cleanData, poId: 'global' };
    
    const [globalDesign, gCreated] = await PODesign.findOrCreate({
      where: { poId: 'global', isActive: true },
      defaults: globalData,
    });
    
    if (!gCreated) {
      await globalDesign.update(globalData);
    }

    console.log(`[PODesignService] Saved design. poId: ${poId}, global updated.`);
    return globalDesign;
  } catch (error) {
    console.error(`[PODesignService] Error in saveDesign:`, error);
    throw error;
  }
};

const getDesign = async (poId) => {
  try {
    // Try to find design for specific poId, fall back to 'global' if not found
    let design = await PODesign.findOne({
      where: { poId: poId, isActive: true },
      order: [['updatedAt', 'DESC']],
    });

    if (!design && poId !== 'global') {
      console.log(`[PODesignService] No specific design for poId: ${poId}, falling back to 'global'`);
      design = await PODesign.findOne({
        where: { poId: 'global', isActive: true },
        order: [['updatedAt', 'DESC']],
      });
    }

    if (design) {
        console.log(`[PODesignService] Returning design. poId: ${design.poId}, color: ${design.primaryColor}, template: ${design.selectedTemplate}`);
    } else {
        console.log(`[PODesignService] No design found anywhere for poId: ${poId}`);
    }

    console.log(`[PODesignService] Fetched design for poId: ${poId}. Found: ${design ? design.poId : 'none'}`);
    return design;
  } catch (error) {
    console.error(`[PODesignService] Error in getDesign:`, error);
    throw error;
  }
};

module.exports = {
  saveDesign,
  getDesign,
};
