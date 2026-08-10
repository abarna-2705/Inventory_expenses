const { requiresCeoApproval } = require('../services/approvalFlowSettingsService');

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

const hasAirTravelLine = (request) => {
	if (!request) return false;
	let items = request.lineItems;
	if (typeof items === 'string') {
		try { items = JSON.parse(items); } catch { items = []; }
	}
	if (!Array.isArray(items)) return false;
	return items.some(item => String(item?.category || '').toLowerCase() === 'air travel');
};

const needsPriceCheck = (requestType, request) => {
	if (requestType === 'Accommodation') return true;
	if (requestType === 'Travel') return hasAirTravelLine(request);
	return true;
};

const getInitialStatus = async (user, requestType = 'Travel', request = null) => {
	const role = (user.role || '').toUpperCase();
	const dept = (user.department || '').toLowerCase();
	const isAccounts = dept === 'accounts' || dept === 'finance';

	if (requestType === 'Advance') {
		if (role === 'CEO') return STATUS.PENDING_PAYMENT;
		return STATUS.PENDING_MANAGER; // Manager or Staff creator -> goes to their reporting_manager
	}

	// Travel / Accommodation Workflow
	if (role === 'CEO') return STATUS.PENDING_TICKET_SEND;

	const skipPriceCheck = !needsPriceCheck(requestType, request);
	let ceoOrNextStatus = STATUS.PENDING_TICKET_SEND;
	if (skipPriceCheck) {
		const amountForDecision = Number(request?.totalAmount) || 0;
		const shouldRequireCeo = await requiresCeoApproval(requestType, amountForDecision);
		ceoOrNextStatus = shouldRequireCeo ? STATUS.PENDING_CEO : STATUS.PENDING_TICKET_SEND;
	}

	if (isAccounts) {
		if (role === 'MANAGER') return skipPriceCheck ? ceoOrNextStatus : STATUS.PRICE_CHECKING;
		return STATUS.PENDING_MANAGER; // Account staff -> Accounts manager approval first
	}

	if (role === 'ADMIN') return skipPriceCheck ? ceoOrNextStatus : STATUS.PRICE_CHECKING;
	if (role === 'MANAGER') return skipPriceCheck ? ceoOrNextStatus : STATUS.PRICE_CHECKING;
	if (role === 'STAFF') return skipPriceCheck ? STATUS.PENDING_MANAGER : STATUS.PRICE_CHECKING;

	return skipPriceCheck ? ceoOrNextStatus : STATUS.PRICE_CHECKING;
};

const getNextStatus = async (currentStatus, user, action, requestType = 'Travel', request = null) => {
	if (action === 'REJECT') return STATUS.REJECTED;
	if (action === 'RETURN') return STATUS.RETURNED;

	const role = (user.role || '').toUpperCase();
	const dept = (user.department || '').toLowerCase();
	const isAccounts = dept === 'accounts' || dept === 'finance';
	const isManager = role === 'MANAGER';
	const amountForDecision = Number(request?.totalAmount) || 0;
	const shouldRequireCeo = await requiresCeoApproval(requestType, amountForDecision);
	// Debug log to help trace unexpected skips of CEO stage
	try {
		console.info(`[WORKFLOW DEBUG] type=${requestType} amount=${amountForDecision} requiresCeo=${shouldRequireCeo}`);
	} catch (e) { /* noop */ }
	const skipCeo = !shouldRequireCeo;
	const ceoNextStatus = requestType === 'Advance' ? STATUS.PENDING_PAYMENT : STATUS.PENDING_TICKET_SEND;
	const ceoOrNextStatus = shouldRequireCeo ? STATUS.PENDING_CEO : ceoNextStatus;

	if (requestType === 'Advance') {
		const creator = request && request.requester ? request.requester : null;
		const creatorRole = creator ? (creator.role || '').toUpperCase() : '';
		const isCreatorsManagerApprover = creator && String(creator.managerId) === String(user.id);

		if (currentStatus === STATUS.PENDING_MANAGER) {
			// Advance requests must be approved by the requester’s configured reporting manager.
			// Any other manager must be blocked from progressing the request.
			if (!isCreatorsManagerApprover) return currentStatus;

			// If the reporting manager IS the CEO, this single approval already
			// counts as the CEO approval too — don't send it to PENDING_CEO again.
			if (role === 'CEO') return STATUS.PENDING_PAYMENT;

			// Otherwise normal rule applies: go to CEO stage only if the
			// threshold actually requires it, else straight to payment.
			return skipCeo ? STATUS.PENDING_PAYMENT : STATUS.PENDING_CEO;
		}
		if (currentStatus === STATUS.PENDING_CEO && role === 'CEO') return STATUS.PENDING_PAYMENT;
		if (currentStatus === STATUS.PENDING_PAYMENT && isAccounts && isManager) return STATUS.APPROVED;
	} else {
		// Travel / Accommodation Flow
		const creator = request && request.requester ? request.requester : null;
		const creatorRole = creator ? (creator.role || '').toUpperCase() : '';
		const creatorDept = creator ? (creator.department || '').toLowerCase() : '';
		const creatorIsAccounts = creatorDept === 'accounts' || creatorDept === 'finance';

		// 1. Other department Staff (not Accounts/Finance, Creator Role = STAFF)
		if (creatorRole === 'STAFF' && !creatorIsAccounts) {
			if (currentStatus === STATUS.PRICE_CHECKING && (action === 'PRICE_CHECK' || action === 'APPROVE') && isAccounts) return STATUS.PENDING_MANAGER;
			if (currentStatus === STATUS.PENDING_MANAGER && action === 'APPROVE' && isManager) return ceoOrNextStatus;
			if (currentStatus === STATUS.PENDING_CEO && action === 'APPROVE' && role === 'CEO') return STATUS.PENDING_TICKET_SEND;
			if (currentStatus === STATUS.PENDING_TICKET_SEND && action === 'APPROVE' && isAccounts) return STATUS.APPROVED;
		}

		// 2. Other department Manager (not Accounts/Finance, Creator Role = MANAGER)
		if (creatorRole === 'MANAGER' && !creatorIsAccounts) {
			if (currentStatus === STATUS.PRICE_CHECKING && (action === 'PRICE_CHECK' || action === 'APPROVE') && isAccounts) return ceoOrNextStatus;
			if (currentStatus === STATUS.PENDING_CEO && action === 'APPROVE' && role === 'CEO') return STATUS.PENDING_TICKET_SEND;
			if (currentStatus === STATUS.PENDING_TICKET_SEND && action === 'APPROVE' && isAccounts) return STATUS.APPROVED;
		}

		// 3. CEO (Creator Role = CEO)
		if (creatorRole === 'CEO') {
			if (currentStatus === STATUS.PENDING_TICKET_SEND && action === 'APPROVE' && isAccounts) return STATUS.APPROVED;
		}

		// 4. Admin (Creator Role = ADMIN)
		if (creatorRole === 'ADMIN') {
			if (currentStatus === STATUS.PRICE_CHECKING && (action === 'PRICE_CHECK' || action === 'APPROVE') && isAccounts) return ceoOrNextStatus;
			if (currentStatus === STATUS.PENDING_CEO && action === 'APPROVE' && role === 'CEO') return STATUS.PENDING_TICKET_SEND;
			if (currentStatus === STATUS.PENDING_TICKET_SEND && action === 'APPROVE' && isAccounts) return STATUS.APPROVED;
		}

		// 5. Account staff (Creator is Accounts/Finance, Creator Role = Staff/not manager)
		if (creatorIsAccounts && creatorRole !== 'MANAGER') {
			if (currentStatus === STATUS.PENDING_MANAGER && action === 'APPROVE' && isAccounts && isManager) return STATUS.PRICE_CHECKING;
			if (currentStatus === STATUS.PRICE_CHECKING && (action === 'PRICE_CHECK' || action === 'APPROVE') && isAccounts) return ceoOrNextStatus;
			if (currentStatus === STATUS.PENDING_CEO && action === 'APPROVE' && role === 'CEO') return STATUS.PENDING_TICKET_SEND;
			if (currentStatus === STATUS.PENDING_TICKET_SEND && action === 'APPROVE' && isAccounts) return STATUS.APPROVED;
		}

		// 6. Accounts manager (Creator is Accounts/Finance, Creator Role = MANAGER)
		if (creatorIsAccounts && creatorRole === 'MANAGER') {
			if (currentStatus === STATUS.PRICE_CHECKING && (action === 'PRICE_CHECK' || action === 'APPROVE') && isAccounts) return ceoOrNextStatus;
			if (currentStatus === STATUS.PENDING_CEO && action === 'APPROVE' && role === 'CEO') return STATUS.PENDING_TICKET_SEND;
			if (currentStatus === STATUS.PENDING_TICKET_SEND && action === 'APPROVE' && isAccounts) return STATUS.APPROVED;
		}

		// Fallbacks/Backward compatibility:
		if (currentStatus === STATUS.PENDING_MANAGER && isManager) return STATUS.PRICE_CHECKING;
		if (currentStatus === STATUS.PRICE_CHECKING && isAccounts) return ceoOrNextStatus;
		if (currentStatus === STATUS.PENDING_CEO && role === 'CEO') return STATUS.PENDING_TICKET_SEND;
		if (currentStatus === STATUS.PENDING_TICKET_SEND && isAccounts) return STATUS.APPROVED;
	}

	return currentStatus;
};

module.exports = {
	STATUS,
	getInitialStatus,
	getNextStatus
};
