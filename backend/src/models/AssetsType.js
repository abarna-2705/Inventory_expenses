const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const AssetsType = sequelize.define('AssetsType', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    assets_type: {
        type: DataTypes.STRING(100),
        allowNull: false,
        field: 'assets_type'
    },
    categoryId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'category_id',
        // references: {
        //     model: 'categories',
        //     key: 'id'
        // }
    },


    createdBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'created_by',
        // references: {
        //     model: 'new_users',
        //     key: 'id'
        // }
    }
}, {
    tableName: 'assetsType',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

// Associations

module.exports = AssetsType;