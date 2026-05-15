const poDesignService = require('../services/poDesignService');

const saveDesign = async (req, res) => {
  try {
    const design = await poDesignService.saveDesign(req.body);
    res.status(200).json({
      success: true,
      data: design,
      message: 'Design saved successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const getDesign = async (req, res) => {
  try {
    const { poId } = req.params;
    const design = await poDesignService.getDesign(poId);
    res.status(200).json({
      success: true,
      data: design,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  saveDesign,
  getDesign,
};
