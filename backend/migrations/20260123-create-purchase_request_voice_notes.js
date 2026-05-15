'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_request_voice_notes', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      pr_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          table: 'purchase_requests',
          field: 'id'
        },
        onDelete: 'CASCADE'
      },
      recorded_by: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          table: 'users',
          field: 'id'
        }
      },
      transcript: Sequelize.TEXT,
      audio_mime_type: Sequelize.STRING(100),
      audio_duration: Sequelize.DECIMAL(8, 2),
      audio_content: {
        type: Sequelize.BLOB('long'),
        allowNull: false
      },
      created_at: Sequelize.DATE
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('purchase_request_voice_notes');
  }
};