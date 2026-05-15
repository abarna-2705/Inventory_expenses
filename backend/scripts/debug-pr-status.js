process.env.NODE_ENV = 'test';
const { User } = require('../src/models');
const { PurchaseRequest, PurchaseRequestApproval } = require('../src/models/Procurement');
const { prepareApp } = require('../src/app');

async function debug() {
    process.env.DB_USE_SQLITE = 'true';
    await prepareApp();
    try {
        console.log('\n--- Recent PRs (Last 5) ---');
        const prs = await PurchaseRequest.findAll({
            attributes: ['id', 'prNumber', 'status', 'quotePrice'],
            include: [{
                model: PurchaseRequestApproval,
                as: 'approvals',
                include: [{ model: User, as: 'approver', attributes: ['username', 'role', 'department'] }]
            }],
            order: [['updatedAt', 'DESC']],
            limit: 5
        });

        prs.forEach(pr => {
            console.log(`PR: ${pr.prNumber} | Status: ${pr.status} | QuotePrice: ${pr.quotePrice}`);
            console.log('Approvals:');
            pr.approvals.forEach(a => {
                console.log(`  - ${a.approver?.username} (${a.approver?.role}, ${a.approver?.department}): ${a.status} (Level ${a.approvalLevel})`);
            });
            console.log('-----------------------------------');
        });

    } catch (error) {
        console.error('Error:', error);
    }
    process.exit();
}

debug();
