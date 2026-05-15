'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Disable foreign keys for safety (SQLite)
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');

    const tables = await queryInterface.showAllTables();
    const hasTable =
      tables.includes('notification_contacts') ||
      tables.includes('NotificationContacts');

    if (hasTable) {
      const oldName = tables.includes('notification_contacts')
        ? 'notification_contacts'
        : 'NotificationContacts';
      await queryInterface.renameTable(oldName, 'notification_contacts_old');
    }

    // Create notification_contacts table
    await queryInterface.createTable('notification_contacts', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },

      name: {
        type: Sequelize.STRING(150),
        allowNull: false,
      },

      contact_type: {
        type: Sequelize.ENUM('email', 'phone'),
        allowNull: false,
      },

      email: {
        type: Sequelize.STRING(200),
        allowNull: true,
      },

      phone: {
        type: Sequelize.STRING(25),
        allowNull: true,
      },

      domain: {
        type: Sequelize.STRING(120),
        allowNull: true,
      },

      allow_email: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },

      allow_whatsapp: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },

      allow_sms: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },

      allow_call: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },

      notes: {
        type: Sequelize.STRING(255),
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

    // Copy old data if exists
    if (hasTable) {
      await queryInterface.sequelize.query(`
        INSERT INTO notification_contacts (
          id,
          name,
          contact_type,
          email,
          phone,
          domain,
          allow_email,
          allow_whatsapp,
          allow_sms,
          allow_call,
          notes,
          is_active,
          created_at,
          updated_at
        )
        SELECT
          id,
          name,
          contact_type,
          email,
          phone,
          domain,
          allow_email,
          allow_whatsapp,
          allow_sms,
          allow_call,
          notes,
          is_active,
          created_at,
          updated_at
        FROM notification_contacts_old
      `);

      await queryInterface.dropTable('notification_contacts_old');
    }

    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');
    await queryInterface.dropTable('notification_contacts');
    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },
};
