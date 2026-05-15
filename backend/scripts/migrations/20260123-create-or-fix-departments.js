'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // SQLite safety
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');

    const tables = await queryInterface.showAllTables();
    const hasDepartments =
      tables.includes('departments') || tables.includes('Departments');

    // Rename old table if exists
    if (hasDepartments) {
      const oldName = tables.includes('departments')
        ? 'departments'
        : 'Departments';

      await queryInterface.renameTable(oldName, 'departments_old');
    }

    // Create departments table
    await queryInterface.createTable('departments', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },

      name: {
        type: Sequelize.STRING(100),
        allowNull: false,
        unique: true,
      },

      code: {
        type: Sequelize.STRING(20),
        allowNull: false,
        unique: true,
      },

      description: {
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

    // Copy data from old table
    if (hasDepartments) {
      await queryInterface.sequelize.query(`
        INSERT INTO departments (
          id,
          name,
          code,
          description,
          is_active,
          created_at,
          updated_at
        )
        SELECT
          id,
          name,
          code,
          description,
          COALESCE(is_active, 1),
          created_at,
          updated_at
        FROM departments_old
      `);

      await queryInterface.dropTable('departments_old');
    }

    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');
    await queryInterface.dropTable('departments');
    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },
};
