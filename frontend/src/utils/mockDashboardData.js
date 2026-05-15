export const MOCK_DASHBOARD_DATA = {
  overview: {
    kpis: {
      totalInventoryValue: 12540000,
      totalSuppliers: 42,
      lowStockItems: 8,
      activePurchaseOrders: 15,
      pendingPOValue: 2450000,
      totalSkus: 850
    }
  },
  inventorySummary: {
    data: {
      inventoryByCategory: [
        { name: 'Electronic Components', totalValue: 4500000, itemCount: 120 },
        { name: 'Power Tools', totalValue: 2800000, itemCount: 85 },
        { name: 'Safety Equipment', totalValue: 1500000, itemCount: 200 },
        { name: 'Raw Materials', totalValue: 3200000, itemCount: 45 },
        { name: 'Office Supplies', totalValue: 540000, itemCount: 400 },
        { name: 'Laboratory Gear', totalValue: 2100000, itemCount: 60 }
      ]
    }
  },
  procurementSummary: {
    data: {
      totalValue: 3500000,
      pendingPRs: [
        { id: 1, pr_number: 'PR-2026-001', department: 'Operations', estimated_cost: 120000, total_amount: 120000, description: 'Laptops for new joinees', status: 'SUBMITTED', requester: { name: 'John Doe' } },
        { id: 2, pr_number: 'PR-2026-002', department: 'Engineering', estimated_cost: 450000, total_amount: 450000, description: 'Server rack maintenance', status: 'SUBMITTED', requester: { name: 'Jane Smith' } },
        { id: 3, pr_number: 'PR-2026-003', department: 'Human Resources', estimated_cost: 15000, total_amount: 15000, description: 'Stationery bundle', status: 'APPROVED', requester: { name: 'Alice Wong' } },
        { id: 4, pr_number: 'PR-2026-004', department: 'Sales', estimated_cost: 85000, total_amount: 85000, description: 'Promotional materials', status: 'SUBMITTED', requester: { name: 'Bob Brown' } },
        { id: 5, pr_number: 'PR-2026-005', department: 'Marketing', estimated_cost: 250000, total_amount: 250000, description: 'Q2 Campaign Assets', status: 'URGENT', requester: { name: 'Charlie Davis' } },
        { id: 6, pr_number: 'PR-2026-006', department: 'IT Support', estimated_cost: 32000, total_amount: 32000, description: 'Keyboard Replacements', status: 'APPROVED', requester: { name: 'David Lee' } },
        { id: 7, pr_number: 'PR-2026-007', department: 'Finance', estimated_cost: 12000, total_amount: 12000, description: 'Audit Software', status: 'SUBMITTED', requester: { name: 'Eve White' } }
      ],
      recentPRs: [
        { id: 1, pr_number: 'PR-2026-001', department: 'Operations', estimated_cost: 120000, description: 'Laptops for new joinees', status: 'SUBMITTED', requester: { name: 'John Doe' } },
        { id: 2, pr_number: 'PR-2026-002', department: 'Engineering', estimated_cost: 450000, description: 'Server rack maintenance', status: 'SUBMITTED', requester: { name: 'Jane Smith' } },
        { id: 3, pr_number: 'PR-2026-003', department: 'Human Resources', estimated_cost: 15000, description: 'Stationery bundle', status: 'APPROVED', requester: { name: 'Alice Wong' } }
      ],
      monthlySpending: [
        { month: 'Jan', totalSpent: 1200000, count: 15, totalValue: 1200000 },
        { month: 'Feb', totalSpent: 1450000, count: 22, totalValue: 1450000 },
        { month: 'Mar', totalSpent: 1100000, count: 10, totalValue: 1100000 },
        { month: 'Apr', totalSpent: 1600000, count: 18, totalValue: 1600000 },
        { month: 'May', totalSpent: 2100000, count: 25, totalValue: 2100000 },
        { month: 'Jun', totalSpent: 1800000, count: 20, totalValue: 1800000 },
        { month: 'Jul', totalSpent: 1950000, count: 21, totalValue: 1950000 }
      ]
    }
  },
  quickStats: {
    data: {
      today: {
        newPRs: 5,
        newPOs: 3,
        itemsWithMovements: 12
      },
      thisMonth: {
        approvedPRValue: 5400000,
        totalPOValue: 4200000
      }
    }
  },
  departmentSpending: {
    data: {
      currentMonthSpending: [
        { department: 'Operations', totalSpent: 1250000 },
        { department: 'IT & Software', totalSpent: 2450000 },
        { department: 'Marketing', totalSpent: 850000 },
        { department: 'Facility Management', totalSpent: 420000 },
        { department: 'Logistics', totalSpent: 600000 },
        { department: 'Research & Dev', totalSpent: 1100000 }
      ]
    }
  },
  analytics: {
    overview: {
      totalSkus: 850,
      totalUnits: 15420,
      totalValue: 12540000,
      lowStock: 8,
      overstock: 12,
      avgUnitValue: 813.23,
      valuePerSku: 14752.94,
      turnoverRate: 0.24
    },
    movement: {
      trends: [
        { month: 'Jan', inbound: 450, outbound: 380, net: 70 },
        { month: 'Feb', inbound: 520, outbound: 410, net: 110 },
        { month: 'Mar', inbound: 480, outbound: 500, net: -20 },
        { month: 'Apr', inbound: 610, outbound: 450, net: 160 },
        { month: 'May', inbound: 700, outbound: 550, net: 150 },
        { month: 'Jun', inbound: 580, outbound: 620, net: -40 },
        { month: 'Jul', inbound: 630, outbound: 590, net: 40 }
      ]
    },
    topItems: [
      { name: 'Industrial Laser Cutter', totalValue: 4500000, itemCode: 'MAC-101', currentStock: 2, category: 'Machinery' },
      { name: 'Cisco Core Switch', totalValue: 1200000, itemCode: 'NET-099', currentStock: 5, category: 'IT' },
      { name: 'Volvo Excavator Arm', totalValue: 850000, itemCode: 'PRT-223', currentStock: 1, category: 'Parts' },
      { name: 'Uninterrupted Power Supply', totalValue: 650000, itemCode: 'ELE-445', currentStock: 12, category: 'Electronics' },
      { name: 'Precision Welding Rig', totalValue: 540000, itemCode: 'MAC-502', currentStock: 3, category: 'Machinery' }
    ],
    financials: {
      stockoutRiskItems: [
        { id: 1, name: 'Mainframe Server Chassis', category: 'IT', currentStock: 2, reorderLevel: 5 },
        { id: 2, name: 'Thermal Paste XG-5', category: 'IT', currentStock: 0, reorderLevel: 10 },
        { id: 3, name: 'Copper Wiring 50m', category: 'Raw Materials', currentStock: 15, reorderLevel: 50 },
        { id: 4, name: 'Employee Safety Vest', category: 'Safety', currentStock: 5, reorderLevel: 20 },
        { id: 5, name: 'Zinc Plated Bolts', category: 'Parts', currentStock: 120, reorderLevel: 500 }
      ]
    }
  },
  supplierPerformance: {
    data: {
      avgLeadTime: 3.2,
      topRatedSuppliers: [
        { name: 'Global Tech Corp', rating: 4.8, orderCount: 124, avgLeadTime: 2.1 },
        { name: 'Reliable Parts Inc', rating: 4.5, orderCount: 89, avgLeadTime: 4.5 },
        { name: 'Secure Logistics', rating: 4.2, orderCount: 56, avgLeadTime: 5.2 },
        { name: 'Prime Raw Materials', rating: 4.7, orderCount: 210, avgLeadTime: 3.8 },
        { name: 'Alpha Fasteners', rating: 4.6, orderCount: 145, avgLeadTime: 2.5 }
      ]
    }
  },
  financialSummary: {
    data: {
      agingPayables: [
        { category: 'Overdue', total: 450000, count: 5 },
        { category: '0-30 Days', total: 1200000, count: 12 },
        { category: '31-60 Days', total: 850000, count: 8 },
        { category: '60+ Days', total: 320000, count: 3 }
      ],
      cashOutflow: [
        { month: 'Jan', total: 1100000 },
        { month: 'Feb', total: 1300000 },
        { month: 'Mar', total: 950000 },
        { month: 'Apr', total: 1400000 },
        { month: 'May', total: 1650000 },
        { month: 'Jun', total: 1200000 },
        { month: 'Jul', total: 1350000 }
      ],
      projectedOutflow: [
        { month: 'Aug', total: 1500000 },
        { month: 'Sep', total: 1200000 },
        { month: 'Oct', total: 1800000 }
      ]
    }
  },
  assetAnalytics: {
    assetYearly: [
      { assets_type: 'IT Infrastructure', totalPurchaseCost: 8500000 },
      { assets_type: 'Vehicle Fleet', totalPurchaseCost: 4200000 },
      { assets_type: 'Industrial Machinery', totalPurchaseCost: 12500000 },
      { assets_type: 'Office Interior', totalPurchaseCost: 2400000 }
    ],
    assetMonthly: [
      { month: 'Jan', totalCost: 1200000 },
      { month: 'Feb', totalCost: 450000 },
      { month: 'Mar', totalCost: 800000 },
      { month: 'Apr', totalCost: 2100000 },
      { month: 'May', totalCost: 1100000 },
      { month: 'Jun', totalCost: 650000 }
    ],
    stationAssets: [
      { station: 'Head Office', assets_type: 'IT Infrastructure', assetCount: 45 },
      { station: 'North Hub', assets_type: 'Vehicle Fleet', assetCount: 12 },
      { station: 'Warehouse A', assets_type: 'Industrial Machinery', assetCount: 8 },
      { station: 'Regional Center', assets_type: 'Office Interior', assetCount: 20 }
    ]
  }
};
