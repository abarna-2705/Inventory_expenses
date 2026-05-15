'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Add quote fields to purchase_requests table
    await queryInterface.addColumn('purchase_requests', 'quote_price', {
      type: Sequelize.DECIMAL(15, 2),
      allowNull: true,
      after: 'rejection_reason'
    });

    await queryInterface.addColumn('purchase_requests', 'quote_document', {
      type: Sequelize.STRING(255),
      allowNull: true,
      after: 'quote_price'
    });

    await queryInterface.addColumn('purchase_requests', 'quote_uploaded_by', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: {
        model: 'users',
        key: 'id'
      },
      after: 'quote_document'
    });

    await queryInterface.addColumn('purchase_requests', 'quote_uploaded_at', {
      type: Sequelize.DATE,
      allowNull: true,
      after: 'quote_uploaded_by'
    });

    // Update status enum to include new quote statuses
    // Note: For SQLite, we need to handle this differently as ALTER COLUMN doesn't work the same way
    // The new statuses will be handled at the application level through Sequelize model
    console.log('✅ Quote fields added successfully');
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('purchase_requests', 'quote_uploaded_at');
    await queryInterface.removeColumn('purchase_requests', 'quote_uploaded_by');
    await queryInterface.removeColumn('purchase_requests', 'quote_document');
    await queryInterface.removeColumn('purchase_requests', 'quote_price');
    console.log('✅ Quote fields removed');
  }
};
