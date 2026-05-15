const { User, PurchaseRequest, PurchaseRequestApproval } = require('../src/models');
const { Op } = require('sequelize');
const { prepareApp } = require('../src/app');

async function debug() {
    await prepareApp();
    try {
        console.log('--- Debugging Finance/Accounts Users ---');
        const users = await User.findAll({
            where: {
                [Op.or]: [
                    { role: 'finance' },
                    { department: { [Op.like]: '%Accounts%' } },
                    { department: { [Op.like]: '%Finance%' } },
                    { email: { [Op.like]: '%asir%' } }
                ]
            },
            attributes: ['id', 'username', 'email', 'role', 'department']
        });
        console.log(JSON.stringify(users, null, 2));

        console.log('\n--- Debugging Recent PRs ---');
        const prs = await PurchaseRequest.findAll({
            attributes: ['id', 'prNumber', 'status', 'quotePrice'],
            include: [{
                model: PurchaseRequestApproval,
                as: 'approvals',
                include: [{ model: User, as: 'approver', attributes: ['username', 'role', 'department'] }]
            }],
            order: [['createdAt', 'DESC']],
            limit: 5
        });
        console.log(JSON.stringify(prs, null, 2));

    } catch (error) {
        console.error('Error:', error);
    }
    process.exit();
}

debug();
