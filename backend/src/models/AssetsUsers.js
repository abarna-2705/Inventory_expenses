const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const AssetsUsers = sequelize.define('AssetsUsers', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    name:{
        type: DataTypes.STRING(200),
        field:'user_name',
    },
    department:{
        type: DataTypes.STRING(200),
        field: 'department'
    },
    phoneNumber:{
        type: DataTypes.STRING(200),
        field:'phone_no'
    },
    email:{
        type: DataTypes.STRING(200),
        field:'email'
    },
    location:{
        type: DataTypes.STRING(200),
        field:'location'
    },
    managerType:{
        type: DataTypes.STRING(200),
        field: 'manager_type'
    },
    managerName:{
        type: DataTypes.STRING(200),
        field: 'manager_name'
    }
},{
    tableName: 'assetsUser',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});


module.exports = AssetsUsers;
