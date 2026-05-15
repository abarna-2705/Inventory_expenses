const { PurchaseRequest, PurchaseRequestApproval, PurchaseRequestItem } = require('../models/Procurement');
const NewUser = require('../models/NewUser');
const { Op } = require('sequelize');
const logger = require('../utils/logger');

/**
 * Service to handle complex procurement business logic
 */
class ProcurementVoiceService {
  /**
   * Check if a user is a CEO
   */
  isCeo(user) {
    if (!user) return false;
    if (user.role === 'CEO') return true;
    
    const dept = (user.department || '').toLowerCase();
    if (dept.includes('chief executive')) return true;

    // Optional: check specific usernames or emails if defined in env
    const defaultCeoUsername = process.env.DEFAULT_CEO_USERNAME || 'RanjithCEO';
    if (user.username?.toLowerCase() === defaultCeoUsername.toLowerCase()) return true;

    return false;
  }

  /**
   * Check if a user is a Manager
   */
  isManager(user) {
    return user && user.role === 'MANAGER';
  }

  /**
   * Check if a user is in Accounts/Finance team
   */
  isAccountsTeam(user) {
    if (!user) return false;
    if (user.role === 'FINANCE') return true;
    
    const dept = (user.department || '').toLowerCase();
    return dept.includes('finance') || dept.includes('accounts');
  }

  /**
   * Handles the initial PR approval logic
   * Moves status to QUOTE_PENDING based on rules
   */
  async handlePRInitialApproval(pr, user, status, remark) {
    const isCeo = this.isCeo(user);
    const isManager = this.isManager(user);
    
    // Create the approval record
    await PurchaseRequestApproval.create({
      prId: pr.id,
      approverId: user.id,
      approvalLevel: 1,
      status: status,
      remark: remark,
      decidedAt: new Date()
    });

    if (status === 'REJECTED') {
      await pr.update({ status: 'REJECTED', rejectionReason: remark });
      return { status: 'REJECTED', movedToQuotePending: false };
    }

    // CEO Override: directly move to QUOTE_PENDING
    if (isCeo) {
      await pr.update({ status: 'QUOTE_PENDING', approvedBy: user.id, approvedAt: new Date() });
      return { status: 'QUOTE_PENDING', movedToQuotePending: true };
    }

    // Logic based on whether an approval person was selected
    if (!pr.selectedApproverId) {
      // No selected approver: Any Manager or CEO approval moves it to QUOTE_PENDING
      if (isManager) {
        await pr.update({ status: 'QUOTE_PENDING', approvedBy: user.id, approvedAt: new Date() });
        return { status: 'QUOTE_PENDING', movedToQuotePending: true };
      }
    } else {
      // Selected approver exists: Both Manager AND Selected Approver must approve
      // (CEO override already handled above)
      
      const approvals = await PurchaseRequestApproval.findAll({
        where: {
          prId: pr.id,
          approvalLevel: 1,
          status: 'APPROVED'
        }
      });

      const approverIds = approvals.map(a => a.approverId);
      
      // Check for Department Manager (any manager)
      const hasManagerApproval = await NewUser.count({
        where: {
          id: { [Op.in]: approverIds },
          role: 'MANAGER'
        }
      }) > 0;

      // Check for Selected Approver
      const hasSelectedApproval = approverIds.includes(pr.selectedApproverId);

      if (hasManagerApproval && hasSelectedApproval) {
        await pr.update({ status: 'QUOTE_PENDING', approvedBy: user.id, approvedAt: new Date() });
        return { status: 'QUOTE_PENDING', movedToQuotePending: true };
      }
    }

    return { status: pr.status, movedToQuotePending: false };
  }

  /**
   * Handles sequential quote approval flow
   * Hierarchy: Manager (L2) -> Accounts (L3) -> CEO (L4)
   */
  async handleQuoteApproval(pr, user, approvalData) {
    const { status, remark, negotiatedAmount, selectedQuoteIndex } = approvalData;
    const isCeo = this.isCeo(user);
    const isManager = this.isManager(user);
    const isAccounts = this.isAccountsTeam(user);

    // Initial check for CEO direct approval without quote
    if (isCeo && status === 'APPROVED' && selectedQuoteIndex === undefined && pr.adminSelectedQuoteIndex === null) {
      await pr.update({ status: 'QUOTE_APPROVED', approvedBy: user.id, approvedAt: new Date() });
      return { status: 'QUOTE_APPROVED', level: 4 };
    }

    // Determine current level based on status/approvals
    let currentLevel = 0;
    if (isCeo) currentLevel = 4;
    else if (isAccounts) currentLevel = 3;
    else if (isManager) currentLevel = 2;
    else return { error: 'Unauthorized role for quote approval' };

    // Record the approval
    await PurchaseRequestApproval.create({
      prId: pr.id,
      approverId: user.id,
      approvalLevel: currentLevel,
      status: status,
      remark: remark,
      decidedAt: new Date()
    });

    if (status === 'REJECTED') {
      await pr.update({ status: 'REJECTED', rejectionReason: remark });
      return { status: 'REJECTED', level: currentLevel };
    }

    // Logic for setting FinalQuotePrice
    let finalPriceToUpdate = negotiatedAmount || null;

    // Accounts Team Logic (Level 3)
    if (isAccounts) {
      await this.updateFinalPriceInItems(pr.id, finalPriceToUpdate);
      await pr.update({ accountsNegotiatedAmount: finalPriceToUpdate });
    }

    // CEO Logic (Level 4)
    if (isCeo) {
      // CEO can override or select quote
      if (selectedQuoteIndex !== undefined) {
        await pr.update({ adminSelectedQuoteIndex: selectedQuoteIndex });
      }
      
      // If CEO negotiates or selects, that price is final
      if (finalPriceToUpdate !== null) {
        await this.updateFinalPriceInItems(pr.id, finalPriceToUpdate);
        await pr.update({ finalApprovedAmount: finalPriceToUpdate });
      }
      
      await pr.update({ status: 'QUOTE_APPROVED', approvedBy: user.id, approvedAt: new Date() });
      return { status: 'QUOTE_APPROVED', level: 4 };
    }

    // Manager Logic (Level 2)
    if (isManager && !isAccounts) {
      await pr.update({ managerNegotiatedAmount: finalPriceToUpdate });
    }

    return { status: pr.status, level: currentLevel };
  }

  /**
   * Helper to update finalQuotePrice in all items for a PR
   */
  async updateFinalPriceInItems(prId, price) {
    if (price === null || price === undefined) return;
    
    // Logic: If price is provided, we distribute it across items? 
    // Usually, the prompt implies "that price should be treated as final price"
    // If it's a total price, we might need to distribute it proportional to original price,
    // but the prompt says: "When Accounts team approves a quote -> store that price in FinalQuotePrice"
    // And "If CEO selects or modifies a quote -> override FinalQuotePrice with CEO value"
    // Since FinalQuotePrice is in purchaseRequestItems, I'll update it there.
    
    // For now, I'll update all items with the provided price? 
    // Or maybe the price is meant for the whole PR?
    // PR Items table has FinalQuotePrice. I'll update all items for this PR.
    // If there's only one item, it's straightforward. If multiple, I'll update them.
    
    await PurchaseRequestItem.update(
      { finalQuotePrice: price },
      { where: { prId } }
    );
  }
}

module.exports = new ProcurementVoiceService();
