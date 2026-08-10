const { DataTypes, INTEGER } = require('sequelize');
const { sequelize } = require('../config/database');
const bcrypt = require('bcryptjs');

const Supplier = sequelize.define('Supplier', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING(200),
    allowNull: false,
    validate: {
      len: [1, 200]
    }

  },
  ownerName: {
    type: DataTypes.STRING(500),
    allowNull: false,
    field: 'owner_name',
  },
  category: {
    type: DataTypes.TEXT,
    allowNull: false,
    get() {
      const raw = this.getDataValue('category');
      if (raw == null) return [];
      // Fully unwrap nested JSON strings until we get a flat array of primitives
      let resolved = raw;
      while (typeof resolved === 'string') {
        try { resolved = JSON.parse(resolved); } catch { return [resolved]; }
      }
      if (!Array.isArray(resolved)) return [resolved];
      // Flatten any remaining JSON string elements
      return resolved.flatMap(item => {
        if (typeof item === 'string') {
          try {
            const inner = JSON.parse(item);
            return Array.isArray(inner) ? inner : [inner];
          } catch { return [item]; }
        }
        return [item];
      });
    },
    set(value) {
      // Fully unwrap nested JSON strings until we get a flat array
      let resolved = value;
      while (typeof resolved === 'string') {
        try { resolved = JSON.parse(resolved); } catch { break; }
      }
      if (Array.isArray(resolved)) {
        // Flatten in case any element is itself a JSON-encoded array string
        const flat = resolved.flatMap(item => {
          if (typeof item === 'string') {
            try {
              const inner = JSON.parse(item);
              return Array.isArray(inner) ? inner : [inner];
            } catch { return [item]; }
          }
          return [item];
        });
        this.setDataValue('category', JSON.stringify(flat));
      } else {
        this.setDataValue('category', JSON.stringify([resolved]));
      }
    }
  },
  password: {
    type: DataTypes.STRING(255),
    allowNull: true,
    field: 'password'
  },
  department: {
    type: INTEGER,
    allowNull: true,
    // references: {
    //   model: 'supplierDepartment',
    //   key: 'id'
    // }
  },
  profileImage: {
    type: DataTypes.STRING(500),
    allowNull: true,
    field: 'profile_image'
  },
  contactPerson: {
    type: DataTypes.STRING(100),
    field: 'contact_person'
  },
  alternateContactPerson: {
    type: DataTypes.STRING(100),
    field: 'alternate_contact_person'
  },
  email: {
    type: DataTypes.STRING(100),
    allowNull: true
  },
  phone: {
    type: DataTypes.STRING(20),
    allowNull: true
  },
  temporaryPhone: {
    type: DataTypes.STRING(20),
    allowNull: true,
    field: 'temporary_phone',
    validate: {
      is: /^[+]?[1-9]\d{0,15}$/
    }
  },
  location: {
    type: DataTypes.STRING(150),
    allowNull: true,
  },
  address: {
    type: DataTypes.TEXT
  },
  city: {
    type: DataTypes.STRING(100)
  },
  state: {
    type: DataTypes.STRING(100)
  },
  pincode: {
    type: DataTypes.STRING(10)
  },
  country: {
    type: DataTypes.STRING(100),
    defaultValue: 'India'
  },
  gstNumber: {
    type: DataTypes.STRING(20),
    field: 'gst_number',
    allowNull: true
  },
  panNumber: {
    type: DataTypes.STRING(15),
    field: 'pan_number',
    allowNull: true
  },
  paymentTerms: {
    type: DataTypes.TEXT,
    allowNull: true,
    defaultValue: JSON.stringify(['30 days']),
    field: 'payment_terms',
    get() {
      const raw = this.getDataValue('paymentTerms');
      if (raw == null) return [];
      let resolved = raw;
      while (typeof resolved === 'string') {
        try {
          const parsed = JSON.parse(resolved);
          if (typeof parsed === 'string' && parsed === resolved) break; // prevent infinite loop if string is valid JSON but same
          resolved = parsed;
        } catch {
          // If it fails to parse, it might be a legacy plan string (e.g. "30 days")
          return [resolved];
        }
      }
      return Array.isArray(resolved) ? resolved : [resolved];
    },
    set(value) {
      if (Array.isArray(value)) {
        this.setDataValue('paymentTerms', JSON.stringify(value));
      } else if (typeof value === 'string') {
        // Try parsing to see if it's already JSON
        try {
          const parsed = JSON.parse(value);
          this.setDataValue('paymentTerms', JSON.stringify(Array.isArray(parsed) ? parsed : [parsed]));
        } catch {
          this.setDataValue('paymentTerms', JSON.stringify([value]));
        }
      } else {
        this.setDataValue('paymentTerms', JSON.stringify([value]));
      }
    }
  },
  creditLimit: {
    type: DataTypes.DECIMAL(15, 2),
    defaultValue: 0,
    field: 'credit_limit'
  },
  rating: {
    type: DataTypes.DECIMAL(3, 2),
    defaultValue: 0,
    validate: {
      min: 0,
      max: 5
    }
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'is_active'
  },
  approvedAt: {
    type: DataTypes.DATE,
    field: 'approved_at',
    allowNull: true
  },
  rejectedAt: {
    type: DataTypes.DATE,
    field: 'rejected_at',
    allowNull: true
  },
  pendingReason: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'pending_reason'
  },
  isPoSupplier: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'is_po_supplier'
  }
}, {
  tableName: 'suppliers',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  hooks: {
    beforeCreate: async (supplier) => {
      if (supplier.password) {
        const salt = await bcrypt.genSalt(10);
        supplier.password = await bcrypt.hash(supplier.password, salt);
      }
    },
    beforeUpdate: async (supplier) => {
      if (supplier.changed('password')) {
        const salt = await bcrypt.genSalt(10);
        supplier.password = await bcrypt.hash(supplier.password, salt);
      }
    }
  }
});

// Instance methods
Supplier.prototype.checkPassword = async function (password) {
  return await bcrypt.compare(password, this.password);
};

Supplier.prototype.toJSON = function () {
  const values = Object.assign({}, this.get());
  delete values.password;
  return values;
};

Supplier.prototype.getFullAddress = function () {
  const addressParts = [this.address, this.city, this.state, this.pincode, this.country]
    .filter(part => part && part.trim() !== '');
  return addressParts.join(', ');
};

Supplier.prototype.updateRating = async function (newRating) {
  this.rating = Math.round((this.rating + newRating) / 2 * 100) / 100;
  await this.save();
};

// Class methods
Supplier.findActive = function () {
  return this.findAll({ where: { isActive: true } });
};

Supplier.findByGST = function (gstNumber) {
  return this.findOne({ where: { gstNumber, isActive: true } });
};

Supplier.searchByName = function (searchTerm) {
  const { Op } = require('sequelize');
  return this.findAll({
    where: {
      name: {
        [Op.like]: `%${searchTerm}%`
      },
      isActive: true
    }
  });
};

module.exports = Supplier;