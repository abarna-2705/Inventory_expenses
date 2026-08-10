const express = require('express');
const { body } = require('express-validator');
const Location = require('../models/Location');
const { asyncHandler } = require('../middleware/errorHandler');
const { auth, requireMinRole } = require('../middleware/auth');
const { commonValidations, checkValidationResult } = require('../middleware/validation');
const NewUser = require('../models/NewUser');

const router = express.Router();

// Indian states and union territories list
const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry'
];

/**
 * @route   GET /api/locations/states
 * @desc    Get list of all Indian states and union territories
 * @access  Private
 */
router.get('/states',
  auth,
  asyncHandler(async (req, res) => {
    res.json({
      success: true,
      data: {
        states: INDIAN_STATES
      }
    });
  })
);

/**
 * @route   GET /api/locations
 * @desc    Get all locations
 * @access  Private
 */
router.get('/',
  auth,
  commonValidations.pagination,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const {
      page = 1,
      limit = 20,
      state,
      division,
      search,
      sortBy = 'createdAt',
      sortOrder = 'DESC'
    } = req.query;

    const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
    const currentPage = Math.max(parseInt(page, 10) || 1, 1);
    const offset = (currentPage - 1) * parsedLimit;

    const where = { isActive: true };

    if (state) {
      where.state = state;
    }

    if (division) {
      where.division = { [require('sequelize').Op.like]: `%${division}%` };
    }

    if (search) {
      where[require('sequelize').Op.or] = [
        { state: { [require('sequelize').Op.like]: `%${search}%` } },
        { division: { [require('sequelize').Op.like]: `%${search}%` } },
        { stationName: { [require('sequelize').Op.like]: `%${search}%` } },
        { stationCode: { [require('sequelize').Op.like]: `%${search}%` } }
      ];
    }

    const sortColumnMap = {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      state: 'state',
      division: 'division',
      stationName: 'station_name',
      stationCode: 'station_code',
    };

    const normalizedSortOrder = String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    const orderColumn = sortColumnMap[sortBy] || 'created_at';

    const { count, rows: locations } = await Location.findAndCountAll({
      where,
      include: [
        {
          model: NewUser,
          as: 'creator',
          attributes: ['id', 'firstName', 'lastName', 'email']
        }
      ],
      limit: parsedLimit,
      offset,
      order: [[orderColumn, normalizedSortOrder]]
    });

    res.json({
      success: true,
      message: 'Locations retrieved successfully',
      data: {
        locations,
        pagination: {
          currentPage,
          totalPages: Math.ceil(count / parsedLimit),
          totalLocations: count,
          hasNext: currentPage * parsedLimit < count,
          hasPrev: currentPage > 1
        }
      }
    });
  })
);

/**
 * @route   GET /api/locations/:id
 * @desc    Get location by ID
 * @access  Private
 */

router.get('/locStates', auth, async (req, res) => {
  const ALL_INDIAN_STATES = [
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
    'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
    'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
    'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
    'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
    'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
    'Delhi (National Capital Territory)', 'Jammu & Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'
  ];

  try {
    const locations = await Location.findAll({
      attributes: ['state', 'division', 'stationName', 'stationCode']
    });

    const dbStates = locations.map(l => l.state);
    const mergedStates = [...new Set([...ALL_INDIAN_STATES, ...dbStates])].sort();

    res.json({
      success: true,
      data: {
        states: mergedStates,
        divisions: locations.map(l => ({ state: l.state, division: l.division })),
        stationNames: locations.map(l => ({
          state: l.state,
          division: l.division,
          station_name: l.stationName,
          station_code: l.stationCode
        })),
        stationCodes: locations.map(l => ({
          state: l.state,
          station_code: l.stationCode
        })),
      }
    });

  } catch (err) {
    res.status(500).json({ success: false });
  }
});





router.get('/:id',
  auth,
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const location = await Location.findByPk(id, {
      include: [
        {
          model: NewUser,
          as: 'creator',
          attributes: ['id', 'firstName', 'lastName', 'email']
        }
      ]
    });

    if (!location) {
      return res.status(404).json({
        success: false,
        message: 'Location not found'
      });
    }

    res.json({
      success: true,
      data: { location }
    });
  })
);

/**
 * @route   POST /api/locations
 * @desc    Create new location
 * @access  Private (Admin/Manager)
 */
router.post('/',
  auth,
  requireMinRole('manager'),
  [
    body('state')
      .notEmpty()
      .withMessage('State or Union Territory is required')
      .isIn(INDIAN_STATES)
      .withMessage('Invalid state or union territory selected'),
    body('division')
      .notEmpty()
      .withMessage('Division is required')
      .trim()
      .isLength({ min: 2, max: 200 })
      .withMessage('Division must be between 2 and 200 characters'),
    body('stationName')
      .notEmpty()
      .withMessage('Station name is required')
      .trim()
      .isLength({ min: 2, max: 200 })
      .withMessage('Station name must be between 2 and 200 characters'),
    body('stationCode')
      .notEmpty()
      .withMessage('Station Code is required')
      .trim()
      .isLength({ min: 2, max: 200 })
      .withMessage('Station Code must be between 2 and 4 characters')
  ],
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { state, division, stationName, stationCode } = req.body;

    const normalize = (str) => (str || '').toLowerCase().replace(/\s+/g, '');

    const existingInDivision = await Location.findAll({
      where: { state, division }
    });

    const normalizedNewName = normalize(stationName);
    const duplicate = existingInDivision.find(
      loc => normalize(loc.stationName) === normalizedNewName
    );

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: `This station is already registered in ${division}, ${state} (as "${duplicate.stationName}")`
      });
    }

    const location = await Location.create({
      state,
      division,
      stationName,
      stationCode,
      createdBy: req.user.id
    });

    const newLocation = await Location.findByPk(location.id, {
      include: [
        {
          model: NewUser,
          as: 'creator',
          attributes: ['id', 'firstName', 'lastName', 'email']
        }
      ]
    });

    res.status(201).json({
      success: true,
      message: 'Location created successfully',
      data: { location: newLocation }
    });
  })
);

/**
 * @route   PUT /api/locations/:id
 * @desc    Update location
 * @access  Private (Admin/Manager)
 */
router.put('/:id',
  auth,
  requireMinRole('manager'),
  commonValidations.id,
  [
    body('state')
      .optional()
      .isIn(INDIAN_STATES)
      .withMessage('Invalid state or union territory selected'),
    body('division')
      .optional()
      .trim()
      .isLength({ min: 2, max: 200 })
      .withMessage('Division must be between 2 and 200 characters'),
    body('stationName')
      .optional()
      .trim()
      .isLength({ min: 2, max: 200 })
      .withMessage('Station name must be between 2 and 200 characters'),
    body('stationCode')
      .optional()
      .trim()
      .isLength({ min: 2, max: 4 })
      .withMessage('Station Code must be between 2 and 4 characters')
  ],
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { state, division, stationName, stationCode } = req.body;

    const location = await Location.findByPk(id);

    if (!location) {
      return res.status(404).json({
        success: false,
        message: 'Location not found'
      });
    }

    const finalState = state !== undefined ? state : location.state;
    const finalDivision = division !== undefined ? division : location.division;
    const finalStationName = stationName !== undefined ? stationName : location.stationName;

    if (stationName !== undefined || division !== undefined || state !== undefined) {
      const normalize = (str) => (str || '').toLowerCase().replace(/\s+/g, '');

      const existingInDivision = await Location.findAll({
        where: { state: finalState, division: finalDivision, id: { [Op.ne]: id } }
      });

      const normalizedNewName = normalize(finalStationName);
      const duplicate = existingInDivision.find(
        loc => normalize(loc.stationName) === normalizedNewName
      );

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: `This station is already registered in ${finalDivision}, ${finalState} (as "${duplicate.stationName}")`
        });
      }
    }

    if (state !== undefined) location.state = state;
    if (division !== undefined) location.division = division;
    if (stationName !== undefined) location.stationName = stationName;
    if (stationCode !== undefined) location.stationCode = stationCode;

    await location.save();

    const updatedLocation = await Location.findByPk(id, {
      include: [
        {
          model: NewUser,
          as: 'creator',
          attributes: ['id', 'firstName', 'lastName', 'email']
        }
      ]
    });

    res.json({
      success: true,
      message: 'Location updated successfully',
      data: { location: updatedLocation }
    });
  })
);

/**
 * @route   DELETE /api/locations/:id
 * @desc    Delete location (soft delete)
 * @access  Private (Admin/Manager)
 */
router.delete('/:id',
  auth,
  requireMinRole('manager'),
  commonValidations.id,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const location = await Location.findByPk(id);

    if (!location) {
      return res.status(404).json({
        success: false,
        message: 'Location not found'
      });
    }

    await location.destroy();

    res.json({
      success: true,
      message: 'Location deleted successfully'
    });
  })
);

module.exports = router;
