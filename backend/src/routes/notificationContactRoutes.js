const express = require('express');
const { body, param, query } = require('express-validator');
const { asyncHandler } = require('../middleware/errorHandler');
const { auth, requireMinRole } = require('../middleware/auth');
const { checkValidationResult } = require('../middleware/validation');
const NotificationContact = require('../models/NotificationContact');

const router = express.Router();

const allowedDomains = NotificationContact.ALLOWED_DOMAINS || ['ninjamedia.in', 'ninjacorp.in'];

const listValidators = [
  query('type')
    .optional()
    .isIn(['email', 'phone'])
    .withMessage('Invalid contact type filter'),
];

const baseValidators = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 150 })
    .withMessage('Name must be 150 characters or fewer'),
  body('contactType')
    .isIn(['email', 'phone'])
    .withMessage('Contact type must be email or phone'),
  body('email')
    .if(body('contactType').equals('email'))
    .isEmail()
    .withMessage('Valid email is required for email contacts'),
  body('email')
    .if(body('contactType').equals('email'))
    .custom((value) => {
      const [, domain] = value.split('@');
      if (!domain || !allowedDomains.includes(domain.toLowerCase())) {
        throw new Error(`Email domain must be one of: ${allowedDomains.join(', ')}`);
      }
      return true;
    }),
  body('phone')
    .if(body('contactType').equals('phone'))
    .matches(/^[+]?[0-9]{7,15}$/)
    .withMessage('Phone number must be between 7 and 15 digits and may start with +'),
  body('allowEmail')
    .optional()
    .isBoolean()
    .withMessage('allowEmail must be boolean'),
  body('allowWhatsApp')
    .optional()
    .isBoolean()
    .withMessage('allowWhatsApp must be boolean'),
  body('allowSms')
    .optional()
    .isBoolean()
    .withMessage('allowSms must be boolean'),
  body('allowCall')
    .optional()
    .isBoolean()
    .withMessage('allowCall must be boolean'),
  body('notes')
    .optional()
    .isLength({ max: 255 })
    .withMessage('Notes must be 255 characters or fewer'),
];

const idValidator = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('Invalid contact id'),
];

router.get('/',
  auth,
  requireMinRole('manager'),
  listValidators,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const { type } = req.query;
    const where = { isActive: true };
    if (type) {
      where.contactType = type;
    }

    const contacts = await NotificationContact.findAll({
      where,
      order: [['created_at', 'DESC']],
    });

    res.json({
      success: true,
      message: 'Notification contacts retrieved successfully',
      data: { contacts },
    });
  }));

router.post('/',
  auth,
  requireMinRole('admin'),
  baseValidators,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const {
      name,
      contactType,
      email,
      phone,
      allowEmail = contactType === 'email',
      allowWhatsApp = false,
      allowSms = false,
      allowCall = false,
      notes = null,
    } = req.body;

    const domain = contactType === 'email' ? email.split('@')[1].toLowerCase() : null;

    const contact = await NotificationContact.create({
      name,
      contactType,
      email: contactType === 'email' ? email.toLowerCase() : null,
      phone: contactType === 'phone' ? phone : null,
      domain,
      allowEmail: contactType === 'email' ? true : Boolean(allowEmail),
      allowWhatsApp: contactType === 'phone' ? Boolean(allowWhatsApp) : false,
      allowSms: contactType === 'phone' ? Boolean(allowSms) : false,
      allowCall: contactType === 'phone' ? Boolean(allowCall) : false,
      notes,
    });

    res.status(201).json({
      success: true,
      message: 'Notification contact created successfully',
      data: { contact },
    });
  }));

router.put('/:id',
  auth,
  requireMinRole('admin'),
  [...idValidator, ...baseValidators],
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const contact = await NotificationContact.findByPk(req.params.id);

    if (!contact) {
      return res.status(404).json({
        success: false,
        message: 'Notification contact not found',
      });
    }

    const {
      name,
      contactType,
      email,
      phone,
      allowEmail = contactType === 'email',
      allowWhatsApp = false,
      allowSms = false,
      allowCall = false,
      notes = null,
    } = req.body;

    const domain = contactType === 'email' ? email.split('@')[1].toLowerCase() : null;

    await contact.update({
      name,
      contactType,
      email: contactType === 'email' ? email.toLowerCase() : null,
      phone: contactType === 'phone' ? phone : null,
      domain,
      allowEmail: contactType === 'email' ? true : Boolean(allowEmail),
      allowWhatsApp: contactType === 'phone' ? Boolean(allowWhatsApp) : false,
      allowSms: contactType === 'phone' ? Boolean(allowSms) : false,
      allowCall: contactType === 'phone' ? Boolean(allowCall) : false,
      notes,
    });

    res.json({
      success: true,
      message: 'Notification contact updated successfully',
      data: { contact },
    });
  }));

router.delete('/:id',
  auth,
  requireMinRole('admin'),
  idValidator,
  checkValidationResult,
  asyncHandler(async (req, res) => {
    const contact = await NotificationContact.findByPk(req.params.id);

    if (!contact) {
      return res.status(404).json({
        success: false,
        message: 'Notification contact not found',
      });
    }

    await contact.update({ isActive: false });

    res.json({
      success: true,
      message: 'Notification contact deleted successfully',
    });
  }));

module.exports = router;
