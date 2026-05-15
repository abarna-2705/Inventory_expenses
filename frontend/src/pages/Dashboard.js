import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Box, Skeleton, Tooltip as MuiTooltip, Switch, FormControlLabel } from '@mui/material';
import { MOCK_DASHBOARD_DATA } from '../utils/mockDashboardData';
import { fetchDashboardData, toggleMockMode } from '../store/slices/dashboardSlice';
import { 
  Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, 
  PieChart, Pie, Cell, ComposedChart, AreaChart, Area
} from 'recharts';
import { FiUsers, FiAlertTriangle, FiShoppingBag, FiMoreHorizontal, FiCheckCircle, FiDollarSign, FiClock } from 'react-icons/fi';
import { getInitials } from '../utils/avatar';

const STAT_CARD_THEMES = [
  { gradient: 'linear-gradient(135deg, #0056b3 0%, #0085db 60%, #00a3ff 100%)', glow: 'rgba(0,133,219,0.35)' },
  { gradient: 'linear-gradient(135deg, #c0392b 0%, #e74c3c 60%, #ff6b6b 100%)', glow: 'rgba(231,76,60,0.35)' },
  { gradient: 'linear-gradient(135deg, #1a6b3a 0%, #28a745 60%, #52d975 100%)', glow: 'rgba(40,167,69,0.35)' },
];

const ConnectedStatCard = ({ title, value, subtitle, icon: Icon, onClick, themeIndex = 0 }) => {
  const theme = STAT_CARD_THEMES[themeIndex % STAT_CARD_THEMES.length];
  return (
    <div 
      onClick={onClick}
      className="rounded-[16px] md:rounded-[24px] p-3 md:p-6 relative overflow-hidden transition-all duration-300 cursor-pointer min-h-[130px] md:min-h-[170px] flex flex-col justify-between group"
      style={{
        background: theme.gradient,
        boxShadow: `0 8px 24px ${theme.glow}, 0 2px 8px rgba(0,0,0,0.1)`,
      }}
      onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-4px)'; e.currentTarget.style.boxShadow = `0 16px 40px ${theme.glow}, 0 4px 12px rgba(0,0,0,0.12)`; }}
      onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = `0 8px 24px ${theme.glow}, 0 2px 8px rgba(0,0,0,0.1)`; }}
    >
      {/* Decorative Patterns */}
      <div className="absolute top-[-20px] right-[-20px] w-16 md:w-[120px] h-16 md:h-[120px] rounded-full opacity-15 group-hover:opacity-25 transition-opacity"
        style={{background: 'white'}} />
      <div className="absolute top-0 right-0 w-12 md:w-24 h-12 md:h-24 pointer-events-none opacity-15 group-hover:opacity-25 transition-opacity">
        <svg width="100%" height="100%" viewBox="0 0 100 100" fill="none">
          <path d="M100 0C100 0 80 5 60 25C40 45 40 75 60 90C80 105 100 100 100 100V0Z" fill="white" />
        </svg>
      </div>
      
      <div className="relative z-10">
        <div className="w-8 h-8 md:w-11 md:h-11 rounded-lg md:rounded-xl bg-white/20 border border-white/30 flex items-center justify-center mb-2 md:mb-4 transition-all duration-500 group-hover:scale-110 group-hover:bg-white/30 shadow-md">
          <Icon size={18} className="text-white md:hidden" />
          <Icon size={22} className="text-white hidden md:block" />
        </div>
      </div>

      <div className="relative z-10">
          <h4 className="text-[20px] md:text-[32px] font-extrabold text-white leading-tight tabular-nums mb-0.5 drop-shadow-sm">{value}</h4>
          <p className="text-white font-bold uppercase tracking-wider mb-1.5 md:mb-2" style={{ fontSize: 'clamp(8px, 2.5vw, 11px)' }}>{title}</p>
        
        {subtitle && (
          <div className="inline-flex items-center px-1.5 md:px-2.5 py-0.5 md:py-1 rounded-md md:rounded-lg bg-white/15 border border-white/20 backdrop-blur-sm">
            <span className="text-white font-bold" style={{ fontSize: 'clamp(7px, 2vw, 10px)' }}>{subtitle}</span>
          </div>
        )}
      </div>
    </div>
  );
};

const formatNumber = (value) =>
  new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(Number.isFinite(Number(value)) ? Number(value) : 0);

const formatCurrencyCompact = (value) => {
  const num = Number(value) || 0;
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)}Cr`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(2)}L`;
  if (num >= 1000) return `₹${(num / 1000).toFixed(1)}k`;
  return `₹${num.toFixed(0)}`;
};

const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
};

const getGreetingEmoji = () => {
    const hour = new Date().getHours();
    if (hour < 12) return '☀️';
    if (hour < 17) return '🌤️';
    return '🌙';
};


const CustomTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white p-3 shadow-card rounded-xl border-none font-medium text-xs">
        {payload.map((entry, index) => (
          <p key={index} className="mb-1 last:mb-0" style={{ color: entry.color || '#3d5af1' }}>
            {entry.name}: {formatCurrencyCompact(entry.value)}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

const Dashboard = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { overview, inventorySummary, procurementSummary, monthlyAnalytics, departmentSpending, quickStats, mockMode } = useSelector((state) => state.dashboard);
  const { user } = useSelector((state) => state.auth);
  
  const [year, setYear] = useState('2026');
  const [searchDept, setSearchDept] = useState('');

  // Force mockMode to false to only show live data as requested
  const effectiveMockMode = false;

  useEffect(() => {
    dispatch(fetchDashboardData(year));
  }, [dispatch, year]);

  const overviewKpis = effectiveMockMode ? MOCK_DASHBOARD_DATA.overview.kpis : (overview?.kpis || {});
  const procurementData = effectiveMockMode ? MOCK_DASHBOARD_DATA.procurementSummary.data : (procurementSummary?.data || {});
  const monthlyData = effectiveMockMode ? MOCK_DASHBOARD_DATA.procurementSummary.data.monthlySpending : (monthlyAnalytics?.data || { counts: [], costs: [] }); // Adjusted mapping if needed
  const quickStatsData = effectiveMockMode ? MOCK_DASHBOARD_DATA.quickStats.data : (quickStats?.data || { today: {}, thisMonth: {} });

  const supplierCount = overviewKpis.totalSuppliers || 0;
  const lowStockCount = overviewKpis.lowStockItems || 0;
  const pendingPOCount = overviewKpis.activePurchaseOrders || 0;
  const pendingPOValue = overviewKpis.pendingPOValue || 0;
  const totalInventoryValue = overviewKpis.totalInventoryValue || 0;

  // New category normalization for charts
  const categoryData = useMemo(() => {
    const rawCategories = effectiveMockMode ? MOCK_DASHBOARD_DATA.inventorySummary.data.inventoryByCategory : (inventorySummary?.data?.inventoryByCategory || []);
    return rawCategories.map(cat => ({
      name: cat.name,
      value: Number(cat.totalValue) || 0,
      itemCount: Number(cat.itemCount) || 0
    })).sort((a, b) => b.value - a.value);
  }, [inventorySummary, mockMode]);


  const donutChartData = categoryData;

  const barChartData = useMemo(() => {
    const monthlySpending = effectiveMockMode ? MOCK_DASHBOARD_DATA.procurementSummary.data.monthlySpending : (procurementSummary?.data?.monthlySpending || []);
    if (monthlySpending.length === 0) return [];
    
    return monthlySpending.map(item => ({
      name: item.month,
      val1: Number(item.totalSpent) || 0,
      val2: (Number(item.totalSpent) || 0) * 1.1 // Budget visual proxy
    }));
  }, [procurementSummary, mockMode]);

  const pendingPRs = useMemo(() => {
    if (Array.isArray(procurementData.pendingPRs) && procurementData.pendingPRs.length > 0) {
      return procurementData.pendingPRs.slice(0, 5).map(pr => ({
        id: pr.id,
        deptName: pr.department || pr.requester?.department || 'N/A',
        amount: pr.totalAmount || pr.total_amount || 0,
        desc: pr.justification || pr.description || 'Purchase Request',
        status: pr.status || 'SUBMITTED'
      }));
    }
    return [];
  }, [procurementData]);

  const deptSpending = useMemo(() => {
    const rawSpending = effectiveMockMode ? MOCK_DASHBOARD_DATA.departmentSpending.data.currentMonthSpending : (departmentSpending?.data?.currentMonthSpending || []);
    if (rawSpending.length > 0) {
      return rawSpending.map(d => ({
        id: d.department,
        department: d.department,
        amount: Number(d.totalSpent) || 0
      }));
    }
    return [];
  }, [departmentSpending, mockMode]);

  const COLORS = ['#0085db', '#00a3ff', '#64b5f6', '#90caf9', '#e3f2fd'];

  const filteredDeptSpending = deptSpending.filter(d => 
    d.department && d.department.toLowerCase().includes(searchDept.toLowerCase())
  );
  
  const totalSpend = deptSpending.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0) || 1;

  const getStatusBadge = (status) => {
    switch(status) {
      case 'Urgent': return <span className="border border-[#ffcdd2] text-[#ff1744] bg-[#fff0f0] text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-md">Urgent</span>;
      case 'Pending': return <span className="border border-[#b2c0ff] text-[#3d5af1] bg-[#e8ecff] text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-md">Pending</span>;
      case 'In Review': return <span className="border border-[#c5caf7] text-[#6979f8] bg-[#f0f2ff] text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-md">In Review</span>;
      default: return <span className="border border-gray-200 text-muted bg-gray-50 text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-md">{status}</span>;
    }
  };

  const handleYearChange = (e) => {
    setYear(e.target.value);
  };

  const isLoading = overview.loading || inventorySummary.loading || procurementSummary.loading || quickStats.loading;
  const cardBaseClasses = "bg-white rounded-card shadow-card hover:shadow-card-hover transition-all duration-200 p-5 md:p-6 cursor-pointer transform hover:-translate-y-0.5";

  if (isLoading && !overviewKpis.totalInventoryValue) {
    return (
        <Box sx={{ p: 4, bgcolor: '#f0f3ff', minHeight: '100vh' }}>
          <Skeleton variant="rectangular" height={200} sx={{ borderRadius: '18px', mb: 3 }} />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
             <Skeleton variant="rectangular" height={150} sx={{ borderRadius: '18px' }} />
             <Skeleton variant="rectangular" height={150} sx={{ borderRadius: '18px' }} />
             <Skeleton variant="rectangular" height={150} sx={{ borderRadius: '18px' }} />
          </div>
          <Box sx={{ mt: 4 }}>
             <Skeleton variant="rectangular" height={400} sx={{ borderRadius: '18px' }} />
          </Box>
        </Box>
    );
  }

  return (
      <div className="p-4 md:p-6 bg-page min-h-screen" style={{fontFamily: "'Plus Jakarta Sans', sans-serif"}}>
        
        {/* Toggle & Title Row */}
        <div className="flex justify-between items-center mb-6">
           <div>
              <div className="flex items-center gap-3 mb-1">
                 <div className="w-1 h-7 rounded-full" style={{background: 'linear-gradient(180deg, #5D87FF, #0085db)'}} />
                 <h1 className="text-2xl font-extrabold text-card-text">Inventory Dashboard</h1>
              </div>
              <p className="text-muted text-[10px] font-black uppercase tracking-[0.2em] ml-4">Real-time Operations Control</p>
           </div>
        </div>

        {/* ROW 1: Banner + Key Insights */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-4 md:gap-5 mb-4 md:mb-5">
          {/* Banner */}
          <div className="rounded-card p-3 md:p-8 flex flex-col md:flex-row items-center justify-between relative overflow-hidden transition-all duration-300 h-full"
            style={{
              background: 'linear-gradient(135deg, #f8faff 0%, #eef3ff 40%, #e8f0ff 100%)',
              boxShadow: '0 2px 12px rgba(93,135,255,0.12), 0 1px 3px rgba(93,135,255,0.08)',
              border: '1px solid rgba(93,135,255,0.12)'
            }}>
            {/* Decorative circles */}
            <div className="absolute top-[-40px] right-[20%] w-[140px] h-[140px] rounded-full opacity-8 pointer-events-none"
              style={{background: 'radial-gradient(circle, #5D87FF 0%, transparent 70%)', filter: 'blur(30px)', opacity: 0.15}} />
            <div className="absolute bottom-[-20px] left-[60%] w-[100px] h-[100px] rounded-full pointer-events-none"
              style={{background: 'radial-gradient(circle, #00a3ff 0%, transparent 70%)', filter: 'blur(25px)', opacity: 0.12}} />

            <div className="relative z-10 w-full md:w-3/5 text-center md:text-left">
              <div className="flex items-center gap-3 mb-4 justify-center md:justify-start">
                 <div className="w-11 h-11 rounded-full overflow-hidden ring-2 ring-white shadow-md"
                   style={{background: 'linear-gradient(135deg, #5D87FF, #0085db)'}}>
                              <div className="w-full h-full flex items-center justify-center text-white font-extrabold text-sm">
                                 {getInitials(`${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'User')}
                              </div>
                 </div>
                 <div>
                    <p className="text-[11px] font-bold text-muted uppercase tracking-widest">{getGreeting()} {getGreetingEmoji()}</p>
                    <h2 className="text-card-text text-xl md:text-[22px] font-bold leading-tight">
                       Welcome back, {user?.firstName || 'Mathew'}!
                    </h2>
                 </div>
              </div>
              <div className="flex gap-3 mb-6 justify-center md:justify-start">
                 <div>
                    <p className="text-[28px] font-bold text-card-text tabular-nums">
                       {(quickStatsData.today?.newPRs || 0) + (quickStatsData.today?.newPOs || 0)}
                    </p>
                    <p className="text-muted text-[11px] font-bold uppercase tracking-wider">Today's Transactions</p>
                 </div>
                 <div className="border-l border-eef0f8 h-10 self-center"></div>
                 <div>
                    <p className="text-[28px] font-bold text-card-text tabular-nums">
                       {quickStatsData.today?.newPRs || 0}
                    </p>
                    <p className="text-muted text-[11px] font-bold uppercase tracking-wider">New Requests</p>
                 </div>
              </div>
              {/* <button 
                onClick={() => navigate('/analytics')} 
                className="text-white px-6 py-2.5 rounded-xl text-sm font-bold transition-all w-max cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, #5D87FF, #0085db)',
                  boxShadow: '0 4px 14px rgba(93,135,255,0.35)'
                }}
                onMouseEnter={e => { e.target.style.boxShadow = '0 6px 20px rgba(93,135,255,0.5)'; e.target.style.transform = 'translateY(-1px)'; }}
                onMouseLeave={e => { e.target.style.boxShadow = '0 4px 14px rgba(93,135,255,0.35)'; e.target.style.transform = 'none'; }}
              >
                View Full Analytics →
              </button> */}
            </div>
            
            <div className="hidden md:block absolute right-0 bottom-0 z-0 w-1/2 h-full pointer-events-none">
               <div className="relative w-full h-full transform transition-all duration-500 hover:scale-105">
                  <img 
                    src="/assets/welcome-illustration.png" 
                    alt="Welcome Illustration" 
                    className="w-full h-full object-contain object-right-bottom"
                  />
               </div>
            </div>
          </div>

          {/* Key Insights */}
          <div className={`${cardBaseClasses} h-full !pb-8`} onClick={() => navigate('/inventory')}
            style={{
              background: 'linear-gradient(145deg, #ffffff 0%, #f8faff 100%)',
              border: '1px solid rgba(93,135,255,0.1)'
            }}>
             <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-2">
                   <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{background: 'linear-gradient(135deg, #5D87FF, #0085db)'}}>
                      <FiDollarSign size={15} className="text-white" />
                   </div>
                   <h3 className="font-bold text-[#1e293b] text-[18px]">Key Insights</h3>
                </div>
                <button className="text-[#64748b] hover:text-[#1e293b] transition-colors"><FiMoreHorizontal size={22} /></button>
             </div>
             
             <div className="mb-6">
                <p className="text-[#64748b] text-[13px] font-semibold mb-1 uppercase tracking-wider">Total Inventory Value</p>
                <div className="flex items-baseline gap-3">
                   <h2 className="text-[34px] font-extrabold text-[#1e293b] leading-tight tabular-nums">{formatCurrencyCompact(totalInventoryValue)}</h2>
                </div>
             </div>
             
             <div>
                <p className="text-[#64748b] text-[13px] font-bold mb-3 uppercase tracking-wider">Distribution</p>
                <div className="flex h-[10px] rounded-full overflow-hidden bg-gray-100 shadow-sm border border-gray-50">
                   {donutChartData.slice(0, 4).map((d, i) => {
                      const percentage = ((d.value / Math.max(donutChartData.reduce((a, b) => a + b.value, 0), 1)) * 100).toFixed(0);
                      return (
                        <MuiTooltip key={i} title={`${d.name}: ${formatCurrencyCompact(d.value)} (${percentage}%)`} arrow>
                          <div 
                            style={{
                              width: `${percentage}%`, 
                              backgroundColor: COLORS[i%5],
                              cursor: 'pointer'
                            }}
                            className="h-full transition-all duration-300 hover:opacity-80"
                          />
                        </MuiTooltip>
                      );
                   })}
                </div>
             </div>
          </div>
        </div>

        {/* ROW 2: Multi-Section Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-5 mb-5">
           {/* PO Trend Chart */}
           <div className="bg-white rounded-card shadow-card p-6 transition-all hover:shadow-card-hover">
              <div className="flex justify-between items-center mb-6">
                 <div>
                    <h3 className="font-bold text-card-text text-[15px] mb-1">Monthly Procurement Trend</h3>
                    <p className="text-muted text-[12px]">Volume vs Cost comparison</p>
                 </div>
                 <div className="flex items-center gap-3">
                    <div className="hidden sm:flex gap-4 text-[10px] font-bold uppercase tracking-wider text-muted">
                        <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-sm bg-brand"></div> PO Amount</div>
                        <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-sm bg-brand-cyan"></div> Budget</div>
                    </div>
                    <select 
                      className="text-xs font-bold border-none bg-brand-pale text-brand rounded-lg px-3 py-1.5 focus:outline-none" 
                      value={year} 
                      onChange={handleYearChange}
                    >
                       <option value="2026">2026</option>
                       <option value="2025">2025</option>
                    </select>
                 </div>
              </div>
              <div className="h-[280px] w-full">
                 <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={barChartData} margin={{top: 10, right: 0, left: -20, bottom: 0}}>
                       <CartesianGrid vertical={false} stroke="#eef0f8" />
                       <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#8c9ab0', fontSize: 11, fontWeight: 500}} dy={10} />
                       <YAxis axisLine={false} tickLine={false} tick={{fill: '#8c9ab0', fontSize: 11, fontWeight: 500}} tickFormatter={(v) => `₹${v/1000}k`} />
                       <Tooltip cursor={{fill: 'rgba(232,236,255,0.4)', radius: [6,6,0,0]}} content={<CustomTooltip />} />
                       <Bar 
                          dataKey="val1" name="PO Amount" fill="#0085db" stackId="a" radius={[0,0,6,6]} barSize={28}
                       />
                       <Bar 
                          dataKey="val2" name="Budget" fill="#00a3ff" stackId="a" radius={[6,6,0,0]} barSize={28}
                       />
                    </ComposedChart>
                 </ResponsiveContainer>
              </div>
           </div>

           {/* Doughnut Chart */}
           <div className="bg-white rounded-card shadow-card p-6 flex flex-col transition-all hover:shadow-card-hover">
              <div className="flex justify-between items-center mb-6">
                 <h3 className="font-bold text-card-text text-[15px]">Expense Category Distribution</h3>
                 <button className="text-muted"><FiMoreHorizontal size={20} /></button>
              </div>
              <div className="flex-1 relative flex items-center justify-center min-h-[220px]">
                 <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                       <Pie
                          data={donutChartData}
                          innerRadius="65%"
                          outerRadius="95%"
                          paddingAngle={0}
                          dataKey="value"
                          stroke="none"
                          onClick={(data) => navigate(`/inventory?category=${encodeURIComponent(data.name)}`)}
                       >
                          {donutChartData.map((entry, index) => (
                             <Cell key={`cell-${index}`} fill={COLORS[index % 5]} style={{cursor: 'pointer'}} />
                          ))}
                       </Pie>
                       <Tooltip content={<CustomTooltip />} />
                    </PieChart>
                 </ResponsiveContainer>
                 <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none translate-y-2">
                    <p className="text-[18px] font-bold text-card-text leading-tight">{formatCurrencyCompact(donutChartData.reduce((a, b) => a + b.value, 0))}</p>
                    <p className="text-[11px] font-bold text-muted uppercase tracking-[0.08em]">Total Value</p>
                 </div>
              </div>
              <div className="mt-8 space-y-4">
                 {donutChartData.slice(0, 3).map((d, i) => (
                    <div key={i} className="flex justify-between items-center">
                       <div className="flex items-center gap-3">
                          <div className="w-3 h-3 rounded-full" style={{backgroundColor: COLORS[i % 5]}}></div>
                          <span className="text-[13px] font-semibold text-card-text">{d.name}</span>
                       </div>
                       <span className="text-[13px] font-bold text-card-text">{formatCurrencyCompact(d.value)}</span>
                    </div>
                 ))}
              </div>
           </div>
        </div>

        {/* ROW 3: Connected KPI Stat Cards */}
        <div className="grid grid-cols-3 gap-3 md:gap-5 mb-6">
           <ConnectedStatCard 
              title="Total Suppliers" 
              value={formatNumber(supplierCount)} 
              subtitle="Active Network"
              icon={FiUsers} 
              onClick={() => navigate('/suppliers')}
              themeIndex={0}
           />
           <ConnectedStatCard 
              title="Low Stock Alerts" 
              value={formatNumber(lowStockCount)} 
              subtitle="Critical Replenishment Need"
              icon={FiAlertTriangle} 
              onClick={() => navigate('/inventory?filter=lowstock')}
              themeIndex={1}
           />
           <ConnectedStatCard 
              title="Pending Purchase Orders" 
              value={formatNumber(pendingPOCount)} 
              subtitle={`${formatCurrencyCompact(pendingPOValue)} Total Value`}
              icon={FiShoppingBag} 
              onClick={() => navigate('/procurement?status=pending')}
              themeIndex={2}
           />
        </div>

        {/* ROW 4: PR List + Dept Spending */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.6fr] gap-5 px-0.5">
           {/* PR List */}
           <div className="bg-white rounded-card shadow-card overflow-hidden flex flex-col transition-all hover:shadow-card-hover">
               <div className="p-6 flex justify-between items-center border-b border-eef0f8">
                  <h3 className="font-bold text-card-text text-[15px]">RECENT PURCHASE REQUESTS</h3>
                  <button onClick={() => navigate('/procurement')} className="text-xs font-bold text-brand hover:text-brand-light transition-colors">View All &rarr;</button>
               </div>
              <div className="divide-y divide-eef0f8">
                 {pendingPRs.map((pr, idx) => (
                    <div key={idx} className="p-5 hover:bg-page transition-colors cursor-pointer flex items-center justify-between group">
                       <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-brand-pale flex items-center justify-center overflow-hidden ring-2 ring-white shadow-sm">
                             <img src="/assets/DocPOOO.jpg" alt="Icon" className="w-full h-full object-cover" />
                           </div>
                          <div>
                             <h5 className="text-[13px] font-bold text-card-text group-hover:text-brand transition-colors">{pr.deptName}</h5>
                             <p className="text-muted text-[11px] font-medium truncate max-w-[140px]">{pr.desc}</p>
                          </div>
                       </div>
                       <div className="text-right">
                          <p className="text-[13px] font-bold text-card-text mb-1">{formatCurrencyCompact(pr.amount)}</p>
                          {getStatusBadge(pr.status)}
                       </div>
                    </div>
                 ))}
              </div>
           </div>

           {/* Dept Table */}
           <div className="bg-white rounded-card shadow-card overflow-hidden transition-all hover:shadow-card-hover">
               <div className="p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-eef0f8">
                  <h3 className="font-bold text-card-text text-[15px]">DEPARTMENTAL SPEND ALLOCATION</h3>
                  <div className="relative w-full sm:w-64">
                     <input 
                        type="text" 
                        placeholder="Search Team..." 
                        className="w-full bg-brand-pale border border-brand/10 rounded-xl px-4 py-2 text-xs font-bold text-brand placeholder:text-brand/50 focus:bg-white transition-all outline-none"
                        value={searchDept}
                        onChange={(e) => setSearchDept(e.target.value)}
                     />
                  </div>
               </div>
              <div className="overflow-x-auto">
                 <table className="w-full text-left border-collapse">
                    <thead>
                       <tr style={{background: 'linear-gradient(135deg, #0056b3 0%, #0085db 60%, #00a3ff 100%)'}}>
                          <th className="px-6 py-4 text-[10px] uppercase tracking-[0.08em] font-black text-white">Department</th>
                          <th className="px-6 py-4 text-[10px] uppercase tracking-[0.08em] font-black text-white text-right">Expenditure</th>
                          <th className="px-6 py-4 text-[10px] uppercase tracking-[0.08em] font-black text-white text-right">Share (%)</th>
                          <th className="px-6 py-4 text-[10px] uppercase tracking-[0.08em] font-black text-white">Utilization</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-eef0f8">
                       {filteredDeptSpending.map((dept, index) => {
                          const percentage = ((Number(dept.amount) / totalSpend) * 100) || 0;
                          return (
                             <tr key={index} className="hover:bg-page transition-colors cursor-pointer group" onClick={() => navigate(`/procurement?department=${encodeURIComponent(dept.department)}`)}>
                                <td className="px-6 py-4 text-[13px] font-bold text-card-text">{dept.department}</td>
                                <td className="px-6 py-4 text-[13px] font-bold text-card-text text-right">{formatCurrencyCompact(dept.amount)}</td>
                                <td className="px-6 py-4 text-[13px] font-bold text-muted text-right">{percentage.toFixed(1)}%</td>
                                <td className="px-6 py-4 min-w-[140px]">
                                   <div className="flex items-center gap-3">
                                      <div className="flex-1 h-1.5 bg-eef0f8 rounded-full overflow-hidden">
                                         <div 
                                            className="h-full bg-brand rounded-full transition-all duration-700"
                                            style={{ width: `${percentage}%` }}
                                         ></div>
                                      </div>
                                      <span className="text-[11px] font-bold text-card-text w-8">{percentage.toFixed(0)}%</span>
                                   </div>
                                </td>
                             </tr>
                          );
                       })}
                    </tbody>
                 </table>
              </div>
           </div>
        </div>
      </div>
  );
};

export default Dashboard;
