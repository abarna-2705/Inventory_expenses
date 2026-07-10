'use client';
import React, { useEffect, useState, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Box, Grid, Typography, Stack, Tabs, Tab,
  ToggleButtonGroup, ToggleButton, Select, MenuItem,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TablePagination,
  Card, useTheme, Chip, Button, CircularProgress,
  Tooltip, IconButton, Paper, Avatar, ListItem, ListItemAvatar, ListItemText,
  Switch, FormControlLabel
} from '@mui/material';
import { MOCK_DASHBOARD_DATA } from '../utils/mockDashboardData';
import Chart from 'react-apexcharts';

import { 
  fetchOverview, fetchInventorySummary, fetchProcurementSummary, 
  fetchAlerts, fetchMonthlyAnalytics, fetchFinancialSummary,
  fetchSupplierPerformance, fetchDepartmentSpending, toggleMockMode
} from '../store/slices/dashboardSlice';
import {
  fetchInventoryAnalytics, fetchTopItemsByValue,
  fetchAssetYearly, fetchAssetMonthly,
  fetchAssetsByStation, fetchCategoryModels, fetchMonthlyApprovedPOCost,
  fetchTopQuotedPR, fetchIndiaWiseSupplier, fetchInvoicePayment
} from '../store/slices/inventorySlice';

import { 
  FiBox, FiLayers, FiAlertTriangle, FiTrash2, 
  FiShoppingCart, FiFileText, FiUsers, FiClock,
  FiDownload, FiArrowUpRight, FiArrowDownRight,
  FiActivity, FiPieChart, FiTrendingUp, FiCreditCard,
  FiDatabase, FiMapPin, FiCheckCircle, FiInfo
} from 'react-icons/fi';

// Shared Styled Paper Component
const SectionPaper = ({ children, className = '', onClick, ...rest }) => {
  return (
    <Paper
      elevation={0}
      onClick={onClick}
      sx={{
        p: { xs: 2.5, md: 3 },
        borderRadius: '4px',
        backgroundColor: 'background.paper',
        border: '1px solid',
        borderColor: 'divider',
        boxShadow: 'none',
        transition: 'all 0.3s ease',
        ...(onClick && {
          cursor: 'pointer',
          '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }
        })
      }}
      className={className}
      {...rest}
    >
      {children}
    </Paper>
  );
};

// Formatting helpers
const formatCurrency = (value) => 
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);

const formatNumber = (value) => 
  new Intl.NumberFormat('en-IN').format(value || 0);

const formatCurrencyCompact = (value) => {
  const num = Number(value) || 0;
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(1)}Cr`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  if (num >= 1000) return `₹${(num / 1000).toFixed(1)}K`;
  return `₹${num}`;
};

const asArray = (value) => (Array.isArray(value) ? value : []);

export default function Analytics() {
  const theme = useTheme();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  
  const [selectedTab, setSelectedTab] = useState(0);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  
  // Redux Selectors
  const { 
    overview, inventorySummary, procurementSummary, 
    financialSummary, supplierPerformance, departmentSpending,
    monthlyAnalytics, mockMode
  } = useSelector((state) => state.dashboard);
  
  const { 
    analytics, topItems, assetYearly,
    assetMonthly, stationAssets, loading: inventoryLoading 
  } = useSelector((state) => state.inventory);

  const categoryBreakdown = asArray(analytics?.categoryBreakdown);
  const movementTrends = asArray(analytics?.movement?.trends);
  const stockoutRiskItems = asArray(analytics?.financials?.stockoutRiskItems);
  const poCosts = asArray(monthlyAnalytics?.data?.poCosts);
  const departmentSpendingRows = asArray(departmentSpending?.data?.currentMonthSpending ?? departmentSpending?.data);
  const departmentTrends = asArray(departmentSpending?.data?.sixMonthTrends);
  const recentPRs = asArray(procurementSummary?.data?.recentPRs);
  const topRatedSuppliers = asArray(supplierPerformance?.data?.topRatedSuppliers);
  const yearlyAssets = asArray(assetYearly);
  const monthlyAssets = asArray(assetMonthly);
  const stationAssetRows = asArray(stationAssets);
  const agingPayables = asArray(financialSummary?.data?.agingPayables);
  const projectedOutflow = asArray(financialSummary?.data?.projectedOutflow);
  const cashOutflow = asArray(financialSummary?.data?.cashOutflow);

  const spendByDepartmentData = useMemo(() => {
    const normalizedCurrent = departmentSpendingRows
      .map((row) => ({
        department: row?.department || 'Other',
        totalSpent: Number(row?.totalSpent || row?.monthlySpent || 0),
      }))
      .filter((row) => Number.isFinite(row.totalSpent));

    const currentTotal = normalizedCurrent.reduce((sum, row) => sum + row.totalSpent, 0);
    if (normalizedCurrent.length > 0 && currentTotal > 0) {
      return normalizedCurrent;
    }

    const aggregated = {};
    departmentTrends.forEach((row) => {
      const department = row?.department || 'Other';
      const amount = Number(row?.monthlySpent || row?.totalSpent || 0);
      if (!Number.isFinite(amount)) return;
      aggregated[department] = (aggregated[department] || 0) + amount;
    });

    return Object.entries(aggregated)
      .map(([department, totalSpent]) => ({ department, totalSpent }))
      .filter((row) => row.totalSpent > 0)
      .sort((a, b) => b.totalSpent - a.totalSpent);
  }, [departmentSpendingRows, departmentTrends]);

  useEffect(() => {
    dispatch(fetchOverview());
    dispatch(fetchInventorySummary());
    dispatch(fetchProcurementSummary());
    dispatch(fetchAlerts());
    dispatch(fetchMonthlyAnalytics(selectedYear));
    dispatch(fetchInventoryAnalytics());
    dispatch(fetchFinancialSummary());
    dispatch(fetchSupplierPerformance());
    dispatch(fetchDepartmentSpending());
    dispatch(fetchAssetYearly());
    dispatch(fetchAssetMonthly(selectedYear));
    dispatch(fetchAssetsByStation());
  }, [dispatch, selectedYear]);

  // Chart Global Config
  const getBaseChartOptions = useMemo(() => ({
    chart: { 
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      foreColor: '#5a6a85',
      toolbar: { show: false },
      sparkline: { enabled: false },
      animations: { enabled: true, speed: 600, animateGradually: { enabled: true } }
    },
    tooltip: { 
      theme: 'light',
      style: { fontSize: '12px' },
      x: { show: true },
      y: { formatter: (val) => formatCurrencyCompact(val) }
    },
    grid: { 
      borderColor: 'rgba(0,0,0,0.05)',
      strokeDashArray: 4,
      padding: { top: 0, right: 0, bottom: 0, left: 10 }
    },
    stroke: { curve: 'smooth', width: 2.5 },
    markers: { size: 0, hover: { size: 6, strokeWidth: 3, strokeColors: "#fff" } },
    dataLabels: { enabled: false }
  }), []);

  const BLUE_PALETTE = ['#008BF1', '#00BAE2', '#0085db', '#7086FD', '#B2C0FF', '#D4DBFF'];

  const Loader = ({ height = 300 }) => (
    <Box sx={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'rgba(255,255,255,0.4)', borderRadius: '18px' }}>
      <CircularProgress size={35} sx={{ color: '#0085db' }} />
    </Box>
  );

  const StatCard = ({ title, value, icon, onClick }) => (
    <Grid item xs={12} sm={6} md={3}>
      <SectionPaper 
        onClick={onClick}
        sx={{ 
          position: 'relative', overflow: 'hidden', p: 3, 
          display: 'flex', flexDirection: 'column', height: '100%',
          bgcolor: '#0085db', border: 'none',
          borderRadius: '24px',
          boxShadow: '0 8px 24px rgba(0,133,219,0.15)',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          '&:hover': { transform: 'translateY(-6px)', boxShadow: '0 16px 32px rgba(0,133,219,0.3)' }
        }}
      >
        {/* Decorative Patterns */}
        <Box sx={{ 
          position: 'absolute', top: 0, right: 0, width: 90, height: 90, 
          opacity: 0.15, pointerEvents: 'none', transform: 'translate(10px, -10px)'
        }}>
          <svg width="100%" height="100%" viewBox="0 0 100 100" fill="none">
            <path d="M100 0C100 0 80 5 60 25C40 45 40 75 60 90C80 105 100 100 100 100V0Z" fill="white" />
          </svg>
        </Box>

        <Box sx={{ 
          width: 46, height: 46, borderRadius: '14px', border: '2px solid rgba(255,255,255,0.6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', 
          color: 'white', mb: 3, transition: 'transform 0.5s ease',
          '.MuiPaper-root:hover &': { transform: 'scale(1.1) rotate(5deg)' }
        }}>
          {React.cloneElement(icon, { size: 24 })}
        </Box>
        <Typography sx={{ color: 'rgba(255,255,255,0.85)', fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', mb: 0.5 }}>{title}</Typography>
        <Typography variant="h4" sx={{ fontWeight: 800, color: 'white', fontSize: '28px', lineHeight: 1.1 }}>{value}</Typography>
      </SectionPaper>
    </Grid>
  );

  const SectionTitle = ({ title, subtitle }) => (
    <Box mb={3}>
      <Typography variant="h6" sx={{ fontWeight: 800, color: '#1a1f36', lineHeight: 1.2 }}>{title}</Typography>
      {subtitle && <Typography variant="body2" sx={{ color: '#5a6a85', mt: 0.5, fontWeight: 500 }}>{subtitle}</Typography>}
    </Box>
  );

  const TABLE_HEADER_STYLE = { 
    '& th': { 
      bgcolor: '#0085db', color: 'white', fontWeight: 700, fontSize: '11px', 
      textTransform: 'uppercase', border: 'none', py: 1.5 
    } 
  };

  return (
    <Box sx={{ p: { xs: 2, md: 4 }, bgcolor: '#f5f7fa', minHeight: '100vh', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {/* HEADER SECTION */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4, flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
          <Box sx={{ width: 80, height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Box component="img" src="/assets/Analytics.svg" sx={{ width: 80, height: 80, objectFit: 'contain' }} />
          </Box>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 800, color: '#1a1f36', fontSize: '28px', textTransform: 'uppercase', letterSpacing: '-0.02em' }}>Analytics</Typography>
            <Typography variant="body1" sx={{ color: '#5A6A85', fontWeight: 600 }}>Enterprise Operations Intelligence</Typography>
          </Box>
        </Box>

        <Stack direction="row" spacing={3} alignItems="center">
           <Box sx={{ 
              display: 'flex', alignItems: 'center', gap: 1.5, bgcolor: 'white', px: 2, py: 1, borderRadius: '12px', 
              border: '1px solid rgba(0,0,0,0.05)', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' 
           }}>
              <Typography sx={{ fontSize: '10px', fontWeight: 800, color: !mockMode ? '#0085db' : '#5a6a85', textTransform: 'uppercase' }}>Live</Typography>
              <Switch size="small" checked={mockMode} onChange={() => dispatch(toggleMockMode())} />
              <Typography sx={{ fontSize: '10px', fontWeight: 800, color: mockMode ? '#0085db' : '#5a6a85', textTransform: 'uppercase' }}>Demo</Typography>
           </Box>
           <Select value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)} size="small" sx={{ bgcolor: 'white', borderRadius: '10px', fontWeight: 700 }}>
              {[2026, 2025, 2024].map(y => <MenuItem key={y} value={y}>{y}</MenuItem>)}
           </Select>
        </Stack>
      </Box>

      {/* KPI STATS */}
      <Grid container spacing={3} mb={4}>
        <StatCard title="Total Inventory Value" value={formatCurrencyCompact(mockMode ? MOCK_DASHBOARD_DATA.analytics.overview.totalValue : analytics?.overview?.totalValue)} icon={<FiBox />} onClick={() => navigate('/inventory')} />
        <StatCard title="Monthly Procurement" value={formatCurrencyCompact(mockMode ? MOCK_DASHBOARD_DATA.procurementSummary.data.totalValue : (procurementSummary?.data?.totalValue || 0))} icon={<FiShoppingCart />} onClick={() => navigate('/procurement')} />
        <StatCard title="Critical Alerts" value={mockMode ? MOCK_DASHBOARD_DATA.analytics.overview.lowStock : (analytics?.overview?.lowStock || 0)} icon={<FiAlertTriangle />} onClick={() => navigate('/inventory?filter=lowstock')} />
        <StatCard title="Capitalized Assets" value={formatCurrencyCompact(mockMode ? MOCK_DASHBOARD_DATA.assetAnalytics.assetYearly.reduce((acc, curr) => acc + Number(curr.totalPurchaseCost || 0), 0) : assetYearly?.reduce((acc, curr) => acc + Number(curr.totalPurchaseCost || 0), 0))} icon={<FiDatabase />} onClick={() => navigate('/inventory/station_assets')} />
      </Grid>

      {/* TABS Navigation - Premium Pill Style */}
      <Box sx={{ mb: 4, bgcolor: '#f0f2f5', p: '6px', borderRadius: '16px', display: 'inline-flex', border: '1px solid rgba(0,0,0,0.05)' }}>
        <Tabs 
          value={selectedTab} 
          onChange={(e, v) => setSelectedTab(v)} 
          variant="scrollable"
          scrollButtons="auto"
          sx={{ 
            minHeight: '44px',
            '& .MuiTabs-indicator': { display: 'none' },
            '& .MuiTabs-flexContainer': { gap: '6px' }
          }}
        >
          {[
            { label: 'Inventory', icon: <FiLayers /> },
            { label: 'Procurement', icon: <FiShoppingCart /> },
            { label: 'Suppliers', icon: <FiUsers /> },
            { label: 'Assets', icon: <FiDatabase /> },
            { label: 'Financial', icon: <FiCreditCard /> }
          ].map((tab, idx) => (
            <Tab 
              key={idx}
              icon={tab.icon} 
              iconPosition="start" 
              label={tab.label} 
              sx={{
                minHeight: '44px',
                borderRadius: '12px',
                fontWeight: 700,
                fontSize: '13px',
                textTransform: 'none',
                color: '#5a6a85',
                px: 3,
                minWidth: '140px',
                transition: 'all 0.2s ease',
                '&.Mui-selected': {
                  color: '#0085db',
                  bgcolor: 'white',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                  transform: 'scale(1.02)'
                },
                '&:hover:not(.Mui-selected)': {
                  bgcolor: 'rgba(0,133,219,0.04)',
                  color: '#0085db'
                }
              }}
            />
          ))}
        </Tabs>
      </Box>

      {/* TAB 0 - INVENTORY */}
      {selectedTab === 0 && (
        <Box>
          <Grid container spacing={3} mb={3}>
            <Grid item xs={12} md={6}>
              <SectionPaper className="h-full">
                <SectionTitle title="Inventory Value by Category" subtitle="Capital concentration across item categories" />
                <Chart type="donut" height={320} series={mockMode ? MOCK_DASHBOARD_DATA.inventorySummary.data.inventoryByCategory.map(c => Number(c.totalValue)) : categoryBreakdown.map(c => Number(c.inventoryValue) || 0)} options={{ ...getBaseChartOptions, labels: mockMode ? MOCK_DASHBOARD_DATA.inventorySummary.data.inventoryByCategory.map(c => c.name) : categoryBreakdown.map(c => c.name || 'Uncategorized'), colors: BLUE_PALETTE, plotOptions: { pie: { donut: { size: '75%', labels: { show: true, total: { show: true, label: 'Asset Value', formatter: (w) => formatCurrencyCompact(w.globals.seriesTotals.reduce((a, b) => a + b, 0)) } } } } } }} />
              </SectionPaper>
            </Grid>
            <Grid item xs={12} md={6}>
              <SectionPaper className="h-full">
                <SectionTitle title="Stock Movement Velocity" subtitle="Comparison of inbound vs outbound flows" />
                <Chart type="area" height={320} series={[{ name: 'Inbound', data: (mockMode ? MOCK_DASHBOARD_DATA.analytics.movement.trends : movementTrends).map(v => Number(v.inbound) || 0) }, { name: 'Outbound', data: (mockMode ? MOCK_DASHBOARD_DATA.analytics.movement.trends : movementTrends).map(v => Number(v.outbound) || 0) }]} options={{ ...getBaseChartOptions, colors: ['#0085db', '#FF4D4D'], xaxis: { categories: (mockMode ? MOCK_DASHBOARD_DATA.analytics.movement.trends : movementTrends).map(t => t.month || 'N/A') } }} />
              </SectionPaper>
            </Grid>
          </Grid>

          <Grid container spacing={3}>
            <Grid item xs={12} md={4}>
              <SectionPaper className="h-full">
                <SectionTitle title="High-Value Inventory" subtitle="Top 5 items by total asset value" />
                <Stack spacing={2}>
                  {(mockMode ? MOCK_DASHBOARD_DATA.analytics.topItems : asArray(topItems)).slice(0, 5).map((item, i) => (
                    <Box key={i} sx={{ p: 2, borderRadius: '12px', bgcolor: '#f8fafd', border: '1px solid rgba(0,0,0,0.03)' }}>
                      <div className="flex justify-between items-center mb-1"><Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{item.name}</Typography><Typography sx={{ fontSize: '13px', fontWeight: 800, color: '#0085db' }}>{formatCurrencyCompact(item.totalValue)}</Typography></div>
                      <div className="flex justify-between items-center"><Typography sx={{ fontSize: '11px', color: '#5a6a85' }}>{item.itemCode} • {item.currentStock} units</Typography><Chip label={item.category} size="small" sx={{ height: 18, fontSize: '9px', fontWeight: 700, bgcolor: '#EBF3FF', color: '#0085db' }} /></div>
                    </Box>
                  ))}
                </Stack>
              </SectionPaper>
            </Grid>
            <Grid item xs={12} md={8}>
              <SectionPaper className="h-full">
                <SectionTitle title="Stockout Risk Analysis" subtitle="Items projected to run out based on velocity" />
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ bgcolor: '#0085db', color: 'white', fontWeight: 700, fontSize: '11px', border: 'none', py: 1.5 }}>ITEM</TableCell>
                        <TableCell sx={{ bgcolor: '#0085db', color: 'white', fontWeight: 700, fontSize: '11px', border: 'none', py: 1.5 }}>CATEGORY</TableCell>
                        <TableCell align="right" sx={{ bgcolor: '#0085db', color: 'white', fontWeight: 700, fontSize: '11px', border: 'none', py: 1.5 }}>STOCK</TableCell>
                        <TableCell align="right" sx={{ bgcolor: '#0085db', color: 'white', fontWeight: 700, fontSize: '11px', border: 'none', py: 1.5 }}>REORDER</TableCell>
                        <TableCell align="center" sx={{ bgcolor: '#0085db', color: 'white', fontWeight: 700, fontSize: '11px', border: 'none', py: 1.5 }}>RISK LEVEL</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                  {(mockMode ? MOCK_DASHBOARD_DATA.analytics.financials.stockoutRiskItems : stockoutRiskItems).map((item, i) => (
                    <TableRow key={i} hover sx={{ '& td': { py: 2.2 } }}>
                      <TableCell sx={{ fontWeight: 700, fontSize: '13px' }}>{item.name}</TableCell><TableCell sx={{ fontSize: '12.5px', color: '#5a6a85' }}>{item.category}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 800, fontSize: '13.5px', color: item.currentStock <= 0 ? '#cc1d1d' : '#0085db' }}>{item.currentStock}</TableCell>
                      <TableCell align="right" sx={{ fontSize: '12.5px', fontWeight: 600 }}>{item.reorderLevel}</TableCell>
                      <TableCell align="center"><Chip label={item.currentStock <= 0 ? "OUT OF STOCK" : "CRITICAL"} size="small" sx={{ height: 22, fontSize: '9px', fontWeight: 800, bgcolor: item.currentStock <= 0 ? '#FFF0F0' : '#FFF4E5', color: item.currentStock <= 0 ? '#cc1d1d' : '#FF9800' }} /></TableCell>
                    </TableRow>
                  ))}</TableBody></Table></TableContainer>
              </SectionPaper>
            </Grid>
          </Grid>
        </Box>
      )}

      {/* TAB 1 - PROCUREMENT */}
      {selectedTab === 1 && (
        <Box>
           <Grid container spacing={3} mb={3}>
              <Grid item xs={12} md={8}>
                 <SectionPaper className="p-6 h-full">
                    <SectionTitle title="Procurement Growth & Volume" subtitle="Monthly trend of purchase order issuance and total spend" />
                    <Chart type="bar" height={340} series={[{ name: 'PO Count', data: (mockMode ? MOCK_DASHBOARD_DATA.procurementSummary.data.monthlySpending : poCosts).map(c => Number(c.count || 0)) }, { name: 'Total Cost', data: (mockMode ? MOCK_DASHBOARD_DATA.procurementSummary.data.monthlySpending : poCosts).map(c => Number(c.totalValue || 0)) }]} options={{ ...getBaseChartOptions, colors: ['#0085db', '#00BAE2'], plotOptions: { bar: { columnWidth: '55%', borderRadius: 8 } }, xaxis: { categories: (mockMode ? MOCK_DASHBOARD_DATA.procurementSummary.data.monthlySpending : poCosts).map(c => c.month || 'N/A') }, yaxis: [{ title: { text: "Count" } }, { opposite: true, labels: { formatter: (v) => formatCurrencyCompact(v) } }] }} />
                 </SectionPaper>
              </Grid>
              <Grid item xs={12} md={4}>
                 <SectionPaper className="h-full">
                    <SectionTitle title="Spend by Department" subtitle="Allocation of funds across organizational units" />
                    {(mockMode ? MOCK_DASHBOARD_DATA.departmentSpending.data.currentMonthSpending : spendByDepartmentData).length > 0 ? (
                      <Chart
                        type="donut"
                        height={340}
                        series={(mockMode ? MOCK_DASHBOARD_DATA.departmentSpending.data.currentMonthSpending : spendByDepartmentData).map((d) => Number(d.totalSpent || 0))}
                        options={{
                          ...getBaseChartOptions,
                          labels: (mockMode ? MOCK_DASHBOARD_DATA.departmentSpending.data.currentMonthSpending : spendByDepartmentData).map((d) => d.department || 'Other'),
                          colors: BLUE_PALETTE,
                          plotOptions: { pie: { donut: { size: '70%' } } }
                        }}
                      />
                    ) : (
                      <Box sx={{ height: 340, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#5a6a85', fontWeight: 600 }}>
                        No department spend data available
                      </Box>
                    )}
                 </SectionPaper>
              </Grid>
           </Grid>
           <SectionPaper className="p-6">
              <SectionTitle title="Recent Procurement Pipeline" subtitle="Status of latest purchase requests and approvals" />
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ bgcolor: '#0085db', color: 'white', fontWeight: 700, fontSize: '11px', border: 'none', py: 1.5 }}>PR NUMBER</TableCell>
                      <TableCell sx={{ bgcolor: '#0085db', color: 'white', fontWeight: 700, fontSize: '11px', border: 'none', py: 1.5 }}>DEPARTMENT</TableCell>
                      <TableCell sx={{ bgcolor: '#0085db', color: 'white', fontWeight: 700, fontSize: '11px', border: 'none', py: 1.5 }}>REQUESTER</TableCell>
                      <TableCell align="right" sx={{ bgcolor: '#0085db', color: 'white', fontWeight: 700, fontSize: '11px', border: 'none', py: 1.5 }}>EST. VALUE</TableCell>
                      <TableCell align="center" sx={{ bgcolor: '#0085db', color: 'white', fontWeight: 700, fontSize: '11px', border: 'none', py: 1.5 }}>STATUS</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                 {(mockMode ? MOCK_DASHBOARD_DATA.procurementSummary.data.pendingPRs : recentPRs).map((pr, i) => (
                    <TableRow key={i} hover sx={{ cursor: 'pointer', '& td': { py: 2.5 } }} onClick={() => navigate(`/procurement/purchase-requests/${pr.id}`)}>
                       <TableCell sx={{ fontWeight: 800, fontSize: '13px', color: '#0085db' }}>{pr.pr_number || pr.prNumber || '-'}</TableCell><TableCell sx={{ fontSize: '12.5px' }}>{pr.department || 'N/A'}</TableCell><TableCell sx={{ fontSize: '12.5px' }}>{pr.requester?.name || [pr.requester?.firstName, pr.requester?.lastName].filter(Boolean).join(' ') || pr.requesterName || 'N/A'}</TableCell><TableCell align="right" sx={{ fontWeight: 800, fontSize: '13px' }}>{formatCurrency(pr.estimatedCost ?? pr.estimated_cost ?? pr.totalAmount ?? pr.total_amount ?? pr.quotePrice ?? pr.quote_price ?? 0)}</TableCell>
                       <TableCell align="center"><Chip label={pr.status} size="small" sx={{ height: 22, fontSize: '9px', fontWeight: 800, bgcolor: pr.status === 'APPROVED' ? '#EBF9F1' : '#F0F3FF', color: pr.status === 'APPROVED' ? '#00C853' : '#0085db' }} /></TableCell>
                    </TableRow>
                 ))}</TableBody></Table></TableContainer>
           </SectionPaper>
        </Box>
      )}

      {/* TAB 2 - SUPPLIERS */}
      {selectedTab === 2 && (
        <Box>
           <Grid container spacing={3} mb={3}>
              <Grid item xs={12} md={8}>
                 <SectionPaper className="h-full">
                    <SectionTitle title="Supplier Reliability Index" subtitle="Performance scoring based on delivery speed & quality" />
                    <Chart type="bar" height={360} series={[{ name: 'Lead Time (Days)', data: (mockMode ? MOCK_DASHBOARD_DATA.supplierPerformance.data.topRatedSuppliers : topRatedSuppliers).map(s => Number(s.avgLeadTime || 0)) }, { name: 'Orders Fulfilled', data: (mockMode ? MOCK_DASHBOARD_DATA.supplierPerformance.data.topRatedSuppliers : topRatedSuppliers).map(s => Number(s.orderCount || 0)) }]} options={{ ...getBaseChartOptions, colors: ['#0085db', '#00BAE2'], plotOptions: { bar: { columnWidth: '45%', borderRadius: 6 } }, xaxis: { categories: (mockMode ? MOCK_DASHBOARD_DATA.supplierPerformance.data.topRatedSuppliers : topRatedSuppliers).map(s => s.name || 'N/A') }, yaxis: [{ title: { text: "Days" } }, { opposite: true, title: { text: "Orders" } }] }} />
                 </SectionPaper>
              </Grid>
              <Grid item xs={12} md={4}>
                 <Stack spacing={3} h="100%">
                    <SectionPaper className="p-6 flex-1 flex flex-col justify-center items-center text-center">
                       <div className="w-16 h-16 rounded-full bg-[#EBF3FF] flex items-center justify-center text-[#0085db] mb-3"><FiClock size={32} /></div>
                       <Typography sx={{ color: '#5a6a85', fontSize: '12px', fontWeight: 700, textTransform: 'uppercase' }}>Avg. Lead Time</Typography>
                       <Typography sx={{ color: '#1a1f36', fontSize: '36px', fontWeight: 800 }}>{mockMode ? MOCK_DASHBOARD_DATA.supplierPerformance.data.avgLeadTime : (supplierPerformance.data?.avgLeadTime ? Number(supplierPerformance.data.avgLeadTime).toFixed(1) : '0.0')} <span className="text-sm">Days</span></Typography>
                    </SectionPaper>
                    <SectionPaper className="p-6 flex-1"><SectionTitle title="Vendor Quality Distribution" /><Chart type="radialBar" height={220} series={mockMode ? [85, 72, 91] : []} options={{ ...getBaseChartOptions, colors: ['#0085db', '#00BAE2', '#7086FD'], labels: ['Delivery', 'Quality', 'Support'] }} /></SectionPaper>
                 </Stack>
              </Grid>
           </Grid>
           <SectionPaper className="p-6">
              <SectionTitle title="Strategic Partner Matrix" subtitle="Key vendors ranked by engagement and performance" />
              <Grid container spacing={2}>
                 {(mockMode ? MOCK_DASHBOARD_DATA.supplierPerformance.data.topRatedSuppliers : topRatedSuppliers).slice(0, 4).map((sup, i) => (
                    <Grid item xs={12} sm={6} md={3} key={i}>
                       <Box onClick={() => navigate('/all-suppliers')} sx={{ p: 2.5, borderRadius: '16px', bgcolor: '#f8fafd', border: '1px solid rgba(0,0,0,0.03)', cursor: 'pointer' }}>
                          <Stack direction="row" spacing={2} alignItems="center" mb={2}><div className="w-10 h-10 rounded-full bg-white flex items-center justify-center font-bold text-[#0085db] shadow-sm">{sup.name.charAt(0)}</div><div><Typography sx={{ fontSize: '14px', fontWeight: 700 }}>{sup.name}</Typography><Typography sx={{ fontSize: '11px', color: '#5a6a85' }}>{sup.orderCount} Orders</Typography></div></Stack>
                          <div className="flex justify-between items-center text-[12px] mb-1"><span className="text-[#5a6a85]">Lead Time</span><span className="font-bold">{sup.avgLeadTime} Days</span></div>
                          <div className="w-full h-1.5 bg-white rounded-full overflow-hidden"><div className="h-full bg-[#0085db]" style={{ width: `${Math.min(100, (10 / Number(sup.avgLeadTime || 1)) * 50)}%` }}></div></div>
                       </Box>
                    </Grid>
                 ))}</Grid>
           </SectionPaper>
        </Box>
      )}

      {/* TAB 3 - ASSETS */}
      {selectedTab === 3 && (
        <Box>
           <Grid container spacing={3} mb={3}>
              <Grid item xs={12} md={6}><SectionPaper className="p-6 h-full"><SectionTitle title="Asset Capitalization" /><Chart type="donut" height={320} series={(mockMode ? MOCK_DASHBOARD_DATA.assetAnalytics.assetYearly : yearlyAssets).map(a => Number(a.totalPurchaseCost || 0))} options={{ ...getBaseChartOptions, labels: (mockMode ? MOCK_DASHBOARD_DATA.assetAnalytics.assetYearly : yearlyAssets).map(a => a.assets_type || 'General') }} /></SectionPaper></Grid>
              <Grid item xs={12} md={6}><SectionPaper className="p-6 h-full"><SectionTitle title="Acquisition Trend" /><Chart type="bar" height={320} series={[{ name: 'Cost', data: (mockMode ? MOCK_DASHBOARD_DATA.assetAnalytics.assetMonthly : monthlyAssets).map(a => Number(a.totalCost || 0)) }]} options={{ ...getBaseChartOptions, colors: ['#0085db'], xaxis: { categories: (mockMode ? MOCK_DASHBOARD_DATA.assetAnalytics.assetMonthly : monthlyAssets).map(a => a.month || 'N/A') } }} /></SectionPaper></Grid>
           </Grid>
           <SectionPaper className="p-6"><SectionTitle title="Geographic Allocation" /><Chart type="bar" height={360} series={Array.from(new Set((mockMode ? MOCK_DASHBOARD_DATA.assetAnalytics.stationAssets : stationAssetRows).map(s => s.assets_type))).map((type) => ({ name: type, data: (mockMode ? MOCK_DASHBOARD_DATA.assetAnalytics.stationAssets : stationAssetRows).filter(s => s.assets_type === type).map(s => s.assetCount) }))} options={{ ...getBaseChartOptions, chart: { stacked: true }, xaxis: { categories: Array.from(new Set((mockMode ? MOCK_DASHBOARD_DATA.assetAnalytics.stationAssets : stationAssetRows).map(s => s.station || 'N/A'))) } }} /></SectionPaper>
        </Box>
      )}

      {/* TAB 4 - FINANCIAL */}
      {selectedTab === 4 && (
        <Box>
           <Grid container spacing={3} mb={3}>
              <Grid item xs={12} md={7}><SectionPaper className="p-6 h-full"><SectionTitle title="Aging Payables" /><Chart type="bar" height={320} series={[{ name: 'Amount', data: (mockMode ? MOCK_DASHBOARD_DATA.financialSummary.data.agingPayables : agingPayables).map(a => Number(a.total || 0)) }]} options={{ ...getBaseChartOptions, colors: ['#0085db'], xaxis: { categories: (mockMode ? MOCK_DASHBOARD_DATA.financialSummary.data.agingPayables : agingPayables).map(a => a.category || 'N/A') } }} /></SectionPaper></Grid>
              <Grid item xs={12} md={5}><SectionPaper className="p-6 h-full"><SectionTitle title="Projected Outflow" /><Stack spacing={2}>{(mockMode ? MOCK_DASHBOARD_DATA.financialSummary.data.projectedOutflow : projectedOutflow).map((projection, i) => (<Box key={i} sx={{ p: 2, borderRadius: '16px', bgcolor: i === 0 ? '#EBF3FF' : '#f8fafd', border: '1px solid rgba(0,0,0,0.03)' }}><div className="flex justify-between items-center"><Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{projection.month}</Typography><Typography sx={{ fontSize: '15px', fontWeight: 800 }}>{formatCurrency(projection.total)}</Typography></div></Box>))}</Stack></SectionPaper></Grid>
           </Grid>
           <SectionPaper className="p-6"><SectionTitle title="Cash Flow Intelligence" /><Chart type="area" height={340} series={[{ name: 'Actual Outflow', data: (mockMode ? MOCK_DASHBOARD_DATA.financialSummary.data.cashOutflow : cashOutflow).map(c => Number(c.total || 0)) }]} options={{ ...getBaseChartOptions, colors: ['#00C853'], xaxis: { categories: (mockMode ? MOCK_DASHBOARD_DATA.financialSummary.data.cashOutflow : cashOutflow).map(c => c.month || 'N/A') } }} /></SectionPaper>
        </Box>
      )}
    </Box>
  );
}
