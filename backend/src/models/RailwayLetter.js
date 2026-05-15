const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const RailwayLetter = sequelize.define('RailwayLetter', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },
    letterNumber: {
        type: DataTypes.STRING(60),
        allowNull: false,
        field: 'letter_number',
    },
    referrenceDate: {
        type: DataTypes.DATEONLY,
        allowNull: false,
        field: 'referrence_date'
    },
    letterSubject: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'letter_subject'
    },
    state: {
        type: DataTypes.STRING(120),
        allowNull: false,
        field: 'state'
    },
    division: {
        type: DataTypes.STRING(120),
        allowNull: false,
        field: 'division'
    },
    stationName: {
        type: DataTypes.STRING(120),
        allowNull: false,
        field: 'station_name'
    },
    category: {
        type: DataTypes.STRING(120),
        allowNull: false,
        field: 'category'
    },
    descritpion: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'descritpion'
    },
    letterDocument: {
        type: DataTypes.STRING(500),
        allowNull: false,
        field: 'letter_document'
    },
    isDeleted: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        field: 'is_deleted',
        defaultValue: false
    },
    createdBy: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'created_by',
    },
    updatedBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'updated_by',
    },
    deletedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'deleted_at',
        defaultValue: null
    },
    deletedBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'deleted_by',
        defaultValue: null
    },
    deletedReason: {
        type: DataTypes.STRING(500),
        allowNull: true,
        field: 'deleted_reason',
        defaultValue: null
    }
}, {
    tableName: 'railway_letters',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
});


module.exports = RailwayLetter;