'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Disable foreign keys for SQLite safety
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');

    const tables = await queryInterface.showAllTables();
    const hasTable =
      tables.includes('notifications') || tables.includes('Notifications');

    if (hasTable) {
      const oldName = tables.includes('notifications')
        ? 'notifications'
        : 'Notifications';
      await queryInterface.renameTable(oldName, 'notifications_old');
    }

    // Create notifications table
    await queryInterface.createTable('notifications', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },

      recipient_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },

      actor_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },

      type: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },

      title: {
        type: Sequelize.STRING(200),
        allowNull: false,
      },

      message: {
        type: Sequelize.TEXT,
        allowNull: false,
      },

      entity_type: {
        type: Sequelize.STRING(100),
        allowNull: true,
      },

      entity_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },

      metadata: {
        type: Sequelize.TEXT,
        allowNull: true,
      },

      is_read: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },

      read_at: {
        type: Sequelize.DATE,
        allowNull: true,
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
        INSERT INTO notifications (
          id,
          recipient_id,
          actor_id,
          type,
          title,
          message,
          entity_type,
          entity_id,
          metadata,
          is_read,
          read_at,
          created_at,
          updated_at
        )
        SELECT
          id,
          recipient_id,
          actor_id,
          type,
          title,
          message,
          entity_type,
          entity_id,
          metadata,
          is_read,
          read_at,
          created_at,
          updated_at
        FROM notifications_old
      `);

      await queryInterface.dropTable('notifications_old');
    }

    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');
    await queryInterface.dropTable('notifications');
    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },
};
