const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const bcrypt = require('bcryptjs');

const NewUser = sequelize.define('NewUser', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    username: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true,
        validate: {
            len: [3, 50],
            isAlphanumeric: true
        }
    },
    email: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
        validate: {
            isEmail: true
        }
    },
    passwordHash: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'password_hash'
    },
    firstName: {
        type: DataTypes.STRING(50),
        allowNull: false,
        field: 'first_name',
        validate: {
            len: [1, 50]
        }
    },
    lastName: {
        type: DataTypes.STRING(50),
        allowNull: false,
        field: 'last_name',
        validate: {
            len: [1, 50]
        }
    },
    role: {
        type: DataTypes.ENUM('CEO', 'ADMIN', 'MANAGER', 'STAFF'),
        allowNull: false
    },
    modulePermission: {
        type: DataTypes.ENUM('INVENTORY', 'EXPENSES', 'BOTH'),
        allowNull: false,
        defaultValue: 'INVENTORY',
        field: 'module_permission'
    },
    department: {
        type: DataTypes.STRING(100),
        allowNull: true
    },
    location: {
        type: DataTypes.STRING(100),
        allowNull: true
    },
    managerType: {
        type: DataTypes.ENUM('REPORTING_MANAGER', 'MANAGER'),
        allowNull: true,
        field: 'manager_type'
    },

    managerId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'manager_id'
    },

    phone: {
        type: DataTypes.STRING(20),
        allowNull: true,
        validate: {
            is: /^[+]?[1-9]\d{0,15}$/
        }
    },
    profileImage: {
        type: DataTypes.TEXT('long'),
        allowNull: true,
        field: 'profile_image'
    },
    isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        field: 'is_active'
    },
    isApproved: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        field: 'is_approved'
    },
    approvedBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'approved_by',
        // references: {
        //     model: 'new_users',
        //     key: 'id'
        // }
    },
    approvedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'approved_at'
    },
    rejectionReason: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'rejection_reason'
    },
    lastLogin: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'last_login'
    },
    carryForwardBalance: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
        defaultValue: 0,
        field: 'carry_forward_balance'
    }
}, {
    tableName: 'new_users',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    hooks: {
        beforeCreate: async (user) => {
            if (user.passwordHash) {
                const salt = await bcrypt.genSalt(10);
                user.passwordHash = await bcrypt.hash(user.passwordHash, salt);
            }
        },
        beforeUpdate: async (user) => {
            if (user.changed('passwordHash')) {
                const salt = await bcrypt.genSalt(10);
                user.passwordHash = await bcrypt.hash(user.passwordHash, salt);
            }
        }
    }
});

// Instance methods
NewUser.prototype.checkPassword = async function (password) {
    return await bcrypt.compare(password, this.passwordHash);
};

NewUser.prototype.getFullName = function () {
    return `${this.firstName} ${this.lastName}`;
};

NewUser.prototype.toJSON = function () {
    const values = Object.assign({}, this.get());
    delete values.passwordHash;
    return values;
};

// Class methods
NewUser.findByEmail = function (email) {
    return this.findOne({ where: { email } }); // Removed isActive check to allow pending users to be found
};

NewUser.findByUsername = function (username) {
    return this.findOne({ where: { username } }); // Removed isActive check to allow pending users to be found
};

NewUser.findActiveByEmail = function (email) {
    return this.findOne({ where: { email, isActive: true, approvalStatus: 'approved' } });
};

NewUser.findPendingUsers = function () {
    return this.findAll({ where: { approvalStatus: 'pending' }, order: [['created_at', 'ASC']] });
};

NewUser.prototype.approve = async function (approvedBy) {
    this.approvalStatus = 'approved';
    this.isActive = true;
    this.approvedBy = approvedBy;
    this.approvedAt = new Date();
    this.rejectionReason = null;
    return await this.save();
};

NewUser.prototype.reject = async function (rejectedBy, reason) {
    this.approvalStatus = 'rejected';
    this.isActive = false;
    this.approvedBy = rejectedBy;
    this.approvedAt = new Date();
    this.rejectionReason = reason;
    return await this.save();
};


module.exports = NewUser;