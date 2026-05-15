const { PurchaseRequest, PurchaseOrder } = require('./src/models/Procurement');
const { sequelize } = require('./src/config/database');

async function checkIds() {
  try {
    await sequelize.authenticate();
    
    const approvedPRs = await PurchaseRequest.findAll({
      where: { status: 'QUOTE_APPROVED' },
      attributes: ['id', 'prNumber']
    });
    console.log('Approved PRs:', approvedPRs.map(p => ({ id: p.id, nr: p.prNumber })));
    
    const pos = await PurchaseOrder.findAll({
      attributes: ['id', 'prId']
    });
    console.log('PO prIds:', pos.map(p => p.prId));
    
    const usedPrIds = pos.map(po => po.prId);
    
    // Manual check of what current logic would do
    const finalPRs = await PurchaseRequest.findAll({
      where: {
        status: 'QUOTE_APPROVED',
        id: {
          notIn: usedPrIds.length ? usedPrIds : [0]
        }
      }
    });
    console.log('Resulting PRs from current logic:', finalPRs.map(p => p.prNumber));

    // Check with filtered nulls
    const filteredUsedIds = usedPrIds.filter(id => id != null);
    const fixedPRs = await PurchaseRequest.findAll({
      where: {
        status: 'QUOTE_APPROVED',
        id: {
          notIn: filteredUsedIds.length ? filteredUsedIds : [0]
        }
      }
    });
    console.log('Resulting PRs with NULLs filtered:', fixedPRs.map(p => p.prNumber));

    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

checkIds();
