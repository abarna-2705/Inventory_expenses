'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Update status enum to include new workflow statuses
    // For MySQL, we need to modify the ENUM type
    await queryInterface.sequelize.query(`
      ALTER TABLE purchase_requests 
      MODIFY COLUMN status ENUM(
        'DRAFT',
        'SUBMITTED',
        'QUOTE_PENDING',
        'QUOTE_SUBMITTED',
        'QUOTE_APPROVED',
        'APPROVED',
        'REJECTED',
        'CONVERTED'
      ) DEFAULT 'DRAFT'
    `);

    console.log('✅ Purchase Request status enum updated successfully');
  },

  down: async (queryInterface, Sequelize) => {
    // Revert to old enum values
    await queryInterface.sequelize.query(`
      ALTER TABLE purchase_requests 
      MODIFY COLUMN status ENUM(
        'DRAFT',
        'SUBMITTED',
        'APPROVED',
        'REJECTED',
        'CONVERTED'
      ) DEFAULT 'DRAFT'
    `);
    
    console.log('✅ Purchase Request status enum reverted');
  }
};
