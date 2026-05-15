const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Category = sequelize.define('Category', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false,
    validate: {
      len: [1, 100]
    }
  },
  description: {
    type: DataTypes.TEXT
  }
}, {
  tableName: 'categories',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

const Unit = sequelize.define('Unit', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING(50),
    allowNull: false,
    validate: {
      len: [1, 50]
    }
  },
  abbreviation: {
    type: DataTypes.STRING(10),
    allowNull: false,
    validate: {
      len: [1, 10]
    }
  },
  description: {
    type: DataTypes.TEXT
  }
}, {
  tableName: 'units',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false
});

const Item = sequelize.define('Item', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  itemCode: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true,
    field: 'item_code',
    validate: {
      len: [1, 50]
    }
  },
  name: {
    type: DataTypes.STRING(200),
    allowNull: false,
    validate: {
      len: [1, 200]
    }
  },
  description: {
    type: DataTypes.TEXT
  },
  categoryId: {
    type: DataTypes.INTEGER,
    field: 'category_id'
  },
  unitId: {
    type: DataTypes.INTEGER,
    field: 'unit_id'
  },
  minimumStock: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0,
    field: 'minimum_stock'
  },
  reorderLevel: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0,
    field: 'reorder_level'
  },
  maximumStock: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0,
    field: 'maximum_stock'
  },
  currentStock: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0,
    field: 'current_stock'
  },
  unitPrice: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0,
    field: 'unit_price'
  },
  barcode: {
    type: DataTypes.STRING(100)
  },
  qrCode: {
    type: DataTypes.STRING(100),
    field: 'qr_code'
  },
  location: {
    type: DataTypes.STRING(100)
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    field: 'is_active'
  },
  createdBy: {
    type: DataTypes.INTEGER,
    field: 'created_by'
  }
}, {
  tableName: 'items',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

const StockMovement = sequelize.define('StockMovement', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  itemId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'item_id'
  },
  movementType: {
    type: DataTypes.ENUM('IN', 'OUT', 'ADJUSTMENT', 'TRANSFER'),
    allowNull: false,
    field: 'movement_type'
  },
  quantity: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  unitPrice: {
    type: DataTypes.DECIMAL(10, 2),
    field: 'unit_price'
  },
  referenceType: {
    type: DataTypes.ENUM('GRN', 'ISSUE', 'RETURN', 'ADJUSTMENT', 'TRANSFER'),
    allowNull: false,
    field: 'reference_type'
  },
  referenceId: {
    type: DataTypes.INTEGER,
    field: 'reference_id'
  },
  remarks: {
    type: DataTypes.TEXT
  },
  performedBy: {
    type: DataTypes.INTEGER,
    field: 'performed_by'
  }
}, {
  tableName: 'stock_movements',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false
});


// Instance methods
Item.prototype.isLowStock = function () {
  return this.currentStock <= this.reorderLevel;
};

Item.prototype.updateStock = async function (quantity, movementType, referenceType, referenceId, performedBy, unitPrice = null) {
  const transaction = await sequelize.transaction();

  try {
    // Update current stock
    if (movementType === 'IN') {
      this.currentStock = parseFloat(this.currentStock) + parseFloat(quantity);
    } else if (movementType === 'OUT') {
      this.currentStock = parseFloat(this.currentStock) - parseFloat(quantity);
    } else if (movementType === 'ADJUSTMENT') {
      this.currentStock = parseFloat(quantity);
    }

    await this.save({ transaction });

    // Create stock movement record
    await StockMovement.create({
      itemId: this.id,
      movementType,
      quantity,
      unitPrice: unitPrice || this.unitPrice,
      referenceType,
      referenceId,
      performedBy
    }, { transaction });

    await transaction.commit();
    return this;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

Item.prototype.getTotalValue = function () {
  return parseFloat(this.currentStock) * parseFloat(this.unitPrice);
};

// Class methods
Item.findLowStock = function () {
  const { Op } = sequelize.Sequelize;
  return this.findAll({
    where: {
      [Op.and]: [
        { isActive: true },
        sequelize.where(
          sequelize.col('current_stock'),
          Op.lte,
          sequelize.col('reorder_level')
        )
      ]
    },
    include: [
      { model: Category, as: 'category' },
      { model: Unit, as: 'unit' }
    ]
  });
};

Item.searchByCode = function (itemCode) {
  return this.findOne({
    where: { itemCode, isActive: true },
    include: [
      { model: Category, as: 'category' },
      { model: Unit, as: 'unit' }
    ]
  });
};

Item.searchByBarcode = function (barcode) {
  return this.findOne({
    where: { barcode, isActive: true },
    include: [
      { model: Category, as: 'category' },
      { model: Unit, as: 'unit' }
    ]
  });
};

module.exports = {
  Category,
  Unit,
  Item,
  StockMovement
};