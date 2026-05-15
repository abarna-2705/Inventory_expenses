const { NewUser, Notification } = require('../models');
const { sendEmail } = require('./emailService');

const STATUS = {
	DRAFT: 'draft',
	PENDING_MANAGER: 'pending_manager',
	PRICE_CHECKING: 'price_checking',
	PENDING_FINANCE: 'pending_finance',
	PENDING_FINANCE_STAFF: 'pending_finance_staff',
	PENDING_CEO: 'pending_ceo',
	PENDING_TICKET_SEND: 'pending_ticket_send',
	PENDING_PAYMENT: 'pending_payment',
	APPROVED: 'approved',
	RETURNED: 'returned',
	REJECTED: 'rejected'
};

const getInitialStatus = (user, requestType = 'Travel') => {
	const role = (user.role || '').toUpperCase();
	const dept = (user.department || '').toLowerCase();
	const isAccounts = dept === 'accounts' || dept === 'finance';

	if (requestType === 'Advance') {
		if (role === 'CEO') return STATUS.PENDING_PAYMENT; 
		if (role === 'MANAGER') return STATUS.PENDING_CEO;
		return STATUS.PENDING_MANAGER;
	}

	// Travel / Accommodation Workflow
	if (role === 'CEO') return STATUS.PENDING_TICKET_SEND; // CEO -> Finance (book)
	
	if (isAccounts) {
		if (role === 'MANAGER') return STATUS.PRICE_CHECKING; // Finance Manager -> Finance Staff (Price check)
		return STATUS.PENDING_CEO; // Finance Staff -> CEO Approve
	}

	if (role === 'ADMIN') return STATUS.PRICE_CHECKING; // Admin -> Finance Staff (Price)
	if (role === 'MANAGER') return STATUS.PRICE_CHECKING; // Manager -> Finance Staff (Price)
	if (role === 'STAFF') return STATUS.PENDING_MANAGER; // Staff -> Manager Approve

	return STATUS.PENDING_MANAGER;
};

const getNextStatus = (currentStatus, user, action, requestType = 'Travel') => {
	if (action === 'REJECT') return STATUS.REJECTED;
	if (action === 'RETURN') return STATUS.RETURNED;

	const role = (user.role || '').toUpperCase();
	const dept = (user.department || '').toLowerCase();
	const isAccounts = dept === 'accounts' || dept === 'finance';
	const isManager = role === 'MANAGER';

	if (requestType === 'Advance') {
		if (currentStatus === STATUS.PENDING_MANAGER && isManager) return STATUS.PENDING_CEO;
		if (currentStatus === STATUS.PENDING_CEO && role === 'CEO') return STATUS.PENDING_PAYMENT;
		if (currentStatus === STATUS.PENDING_PAYMENT && isAccounts && isManager) return STATUS.APPROVED;
	} else {
		// Travel / Accommodation Flow
		// 1. Staff -> Manager
		if (currentStatus === STATUS.PENDING_MANAGER && isManager) return STATUS.PRICE_CHECKING;
		
		// 2. Manager/Admin/Finance Manager -> Finance Staff (Check Price)
		if (currentStatus === STATUS.PRICE_CHECKING && isAccounts) return STATUS.PENDING_CEO;
		
		// 3. Finance Staff -> CEO Approve
		if (currentStatus === STATUS.PENDING_CEO && role === 'CEO') return STATUS.PENDING_TICKET_SEND;
		
		// 4. CEO -> Finance Staff (Book Ticket)
		if (currentStatus === STATUS.PENDING_TICKET_SEND && isAccounts) return STATUS.APPROVED;
	}

	return currentStatus;
};

module.exports = {
	STATUS,
	getInitialStatus,
	getNextStatus
};
