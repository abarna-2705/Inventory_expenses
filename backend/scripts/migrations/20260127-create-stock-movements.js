'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('stock_movements', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },

      item_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'items',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },

      movement_type: {
        type: Sequelize.STRING(20),
        allowNull: false,
      },

      quantity: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
      },

      unit_price: {
        type: Sequelize.DECIMAL(10, 2),
      },

      reference_type: {
        type: Sequelize.STRING(20),
        allowNull: false,
      },

      reference_id: {
        type: Sequelize.INTEGER,
      },

      remarks: {
        type: Sequelize.TEXT,
      },

      performed_by: {
        type: Sequelize.INTEGER,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },

      created_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('stock_movements');
  },
};
