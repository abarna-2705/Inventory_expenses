'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('items', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },

      item_code: {
        type: Sequelize.STRING(50),
        allowNull: false,
        unique: true,
      },

      name: {
        type: Sequelize.STRING(200),
        allowNull: false,
      },

      description: {
        type: Sequelize.TEXT,
      },

      category_id: {
        type: Sequelize.INTEGER,
        references: {
          model: 'categories',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },

      unit_id: {
        type: Sequelize.INTEGER,
        references: {
          model: 'units',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },

      minimum_stock: {
        type: Sequelize.DECIMAL(10, 2),
        defaultValue: 0,
      },

      reorder_level: {
        type: Sequelize.DECIMAL(10, 2),
        defaultValue: 0,
      },

      maximum_stock: {
        type: Sequelize.DECIMAL(10, 2),
        defaultValue: 0,
      },

      current_stock: {
        type: Sequelize.DECIMAL(10, 2),
        defaultValue: 0,
      },

      unit_price: {
        type: Sequelize.DECIMAL(10, 2),
        defaultValue: 0,
      },

      barcode: {
        type: Sequelize.STRING(100),
      },

      qr_code: {
        type: Sequelize.STRING(100),
      },

      location: {
        type: Sequelize.STRING(100),
      },

      is_active: {
        type: Sequelize.BOOLEAN,
        defaultValue: true,
      },

      created_by: {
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

      updated_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('items');
  },
};
