'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Disable foreign keys temporarily (for SQLite safety)
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');

    const tables = await queryInterface.showAllTables();
    const hasTable = tables.includes('suppliers') || tables.includes('Suppliers');

    if (hasTable) {
      const oldName = tables.includes('suppliers') ? 'suppliers' : 'Suppliers';
      await queryInterface.renameTable(oldName, 'suppliers');
    }

    // Create suppliers table
    await queryInterface.createTable('suppliers', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },

      name: {
        type: Sequelize.STRING(200),
        allowNull: false,
      },

      category: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },

      department: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },

      contact_person: {
        type: Sequelize.STRING(100),
        allowNull: true,
      },

      email: {
        type: Sequelize.STRING(100),
        allowNull: true,
      },

      phone: {
        type: Sequelize.STRING(20),
        allowNull: false,
      },

      location: {
        type: Sequelize.STRING(150),
        allowNull: false,
      },

      address: {
        type: Sequelize.TEXT,
        allowNull: true,
      },

      city: {
        type: Sequelize.STRING(100),
        allowNull: true,
      },

      state: {
        type: Sequelize.STRING(100),
        allowNull: true,
      },

      pincode: {
        type: Sequelize.STRING(10),
        allowNull: true,
      },

      country: {
        type: Sequelize.STRING(100),
        allowNull: false,
        defaultValue: 'India',
      },

      gst_number: {
        type: Sequelize.STRING(20),
        allowNull: true,
      },

      pan_number: {
        type: Sequelize.STRING(15),
        allowNull: true,
      },

      payment_terms: {
        type: Sequelize.STRING(100),
        allowNull: false,
        defaultValue: '30 days',
      },

      credit_limit: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: false,
        defaultValue: 0,
      },

      rating: {
        type: Sequelize.DECIMAL(3, 2),
        allowNull: false,
        defaultValue: 0,
      },

      pending_reason: {
        type: Sequelize.TEXT,
        allowNull: true,
      },

      is_active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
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

    // Copy old data if table exists
    if (hasTable) {
      await queryInterface.sequelize.query(`
        INSERT INTO suppliers (
          id,
          name,
          category,
          department,
          contact_person,
          email,
          phone,
          location,
          address,
          city,
          state,
          pincode,
          country,
          gst_number,
          pan_number,
          payment_terms,
          credit_limit,
          rating,
          is_active,
          created_at,
          updated_at
        )
        SELECT
          id,
          name,
          category,
          department,
          contact_person,
          email,
          phone,
          location,
          address,
          city,
          state,
          pincode,
          country,
          gst_number,
          pan_number,
          payment_terms,
          credit_limit,
          rating,
          is_active,
          created_at,
          updated_at
        FROM suppliers
      `);

      await queryInterface.dropTable('suppliers');
    }

    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');
    await queryInterface.dropTable('suppliers');
    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },
};
