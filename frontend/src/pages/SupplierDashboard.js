import React, { useEffect, useState, useMemo } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, useTheme, useMediaQuery, Toolbar } from '@mui/material';
import {
    KeyboardArrowDown as KeyboardArrowDownIcon,
    TrendingUp as TrendingUpIcon,
    TrendingDown as TrendingDownIcon,
    ShoppingCart as ShoppingCartIcon,
} from '@mui/icons-material';
import { Package } from 'lucide-react';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    ArcElement,
    Title,
    Tooltip,
    Legend,
} from 'chart.js';
import { authAPI } from '../services/api';
import SupplierPageHeader from '../components/Supplier/SupplierPageHeader';

ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    ArcElement,
    Title,
    Tooltip,
    Legend
);

const formatNumber = (value) =>
    new Intl.NumberFormat('en-IN', {
        maximumFractionDigits: 0,
    }).format(Number.isFinite(Number(value)) ? Number(value) : 0);

const SupplierDashboard = () => {
    const navigate = useNavigate();
    const [dashboardData, setDashboardData] = useState(null);
    const [loading, setLoading] = useState(true);
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));
    const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

    useEffect(() => {
        const fetchDashboard = async () => {
            try {
                const response = await authAPI.getSupplierDashboard();
                if (response.data.success) {
                    setDashboardData(response.data.data);
                }
            } catch (error) {
                console.error("Error fetching dashboard data:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchDashboard();
    }, []);

    const kpis = dashboardData?.kpis || { productCount: 0, invoiceCount: 0 };

    const metrics = [
        {
            title: 'No. of Products',
            value: formatNumber(kpis.productCount),
            trend: 12.5,
            icon: <Package size={22} strokeWidth={1.5} className="text-gray-800" />,
            colorType: 'primary',
        },
        {
            title: 'No. of Invoices',
            value: formatNumber(kpis.invoiceCount),
            trend: 8.2,
            icon: <ShoppingCartIcon sx={{ fontSize: '22px' }} />,
            colorType: 'primary',
        },
    ];

    const productsMonthWiseData = useMemo(() => {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const data = months.map(month => ({ label: month, count: 0 }));

        if (dashboardData?.productsByMonth) {
            dashboardData.productsByMonth.forEach(item => {
                const monthIndex = parseInt(item.month) - 1;
                if (monthIndex >= 0 && monthIndex < 12) {
                    data[monthIndex].count = item.count;
                }
            });
        }
        return data;
    }, [dashboardData]);

    const paymentStatusSummary = useMemo(() => {
        const summary = { completed: 0, pending: 0, cancelled: 0, total: 0 };
        if (dashboardData?.paymentStatusSummary) {
            dashboardData.paymentStatusSummary.forEach(item => {
                const status = item.paymentStatus.toLowerCase();
                const count = parseInt(item.count);
                summary.total += count;
                if (status === 'completed') summary.completed += count;
                else if (status === 'pending') summary.pending += count;
                else if (status === 'cancelled') summary.cancelled += count;
            });
        }
        return summary;
    }, [dashboardData]);

    const completionPercentage = useMemo(() => {
        if (paymentStatusSummary.total === 0) return 0;
        return Math.round((paymentStatusSummary.completed / paymentStatusSummary.total) * 100);
    }, [paymentStatusSummary]);

    const recentActivities = useMemo(() => {
        if (!dashboardData?.recentCatalog) return [];
        return dashboardData.recentCatalog.map(item => ({
            id: item.id,
            name: item.productName,
            price: item.price,
            date: new Date(item.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
            image: Array.isArray(item.images) && item.images.length > 0 ? item.images[0] : '/assets/recent/item1.png',
            status: item.isAvailable ? 'Available' : 'Out of Stock'
        }));
    }, [dashboardData]);

    if (loading) return <Box sx={{ p: 4, textAlign: 'center' }}>Loading dashboard...</Box>;

    return (
        <Box sx={{ p: 0, minHeight: '100vh', backgroundColor: 'transparent' }}>
            <SupplierPageHeader
                title="Supplier Overview"
                subtitle="Monitor your products, invoices, and logistics status in real-time"
                icon="/assets/supplier.svg"
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 flex flex-col gap-6">
                    <div className="grid grid-cols-2 gap-4 md:gap-6">
                        {metrics.map((metric, idx) => (
                            <div
                                key={idx}
                                onClick={() => metric.title === 'No. of Products' ? navigate('/supplier_catalog') : navigate('/supplier_invoices')}
                                className="bg-white p-5 md:p-8 rounded-[24px] md:rounded-[32px] shadow-sm border border-gray-100/50 relative overflow-hidden group hover:shadow-md transition-all cursor-pointer"
                            >
                                <div className="absolute top-0 right-0 w-32 h-32 bg-orange-50/50 rounded-full -mr-16 -mt-16 group-hover:scale-110 transition-transform"></div>
                                <div className="flex items-start justify-between mb-4 relative z-10">
                                    <div className="w-10 h-10 md:w-14 md:h-14 rounded-xl md:rounded-2xl bg-orange-50 flex items-center justify-center text-orange-600">
                                        {React.cloneElement(metric.icon, { size: isMobile ? 18 : 22 })}
                                    </div>
                                    <div className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full ${metric.trend < 0 ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>
                                        {metric.trend >= 0 ? <TrendingUpIcon sx={{ fontSize: '14px' }} /> : <TrendingDownIcon sx={{ fontSize: '14px' }} />}
                                        {metric.trend > 0 ? '+' : ''}{metric.trend}%
                                    </div>
                                </div>
                                <div className="relative z-10">
                                    <div className="text-sm font-medium text-gray-500 mb-1">{metric.title}</div>
                                    <div className="text-4xl font-bold text-gray-900">{metric.value}</div>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="bg-white rounded-[2rem] p-8 shadow-sm border border-gray-100 flex-1 flex flex-col relative overflow-hidden">
                        <div className="flex items-center justify-between mb-8 relative z-10">
                            <h2 className="text-xl font-bold text-gray-900">Products Delivered</h2>
                            <div className="flex items-center gap-2 text-sm font-bold text-gray-500 bg-white px-4 py-2 rounded-xl shadow-sm cursor-pointer border border-gray-100 hover:bg-gray-50 transition-colors">
                                {new Date().getFullYear()} <KeyboardArrowDownIcon fontSize="small" className="text-gray-400" />
                            </div>
                        </div>

                        <div className="relative flex-1 w-full min-h-[300px] z-10 pb-4">
                            <svg viewBox="0 0 800 300" className="w-full h-full overflow-visible">
                                {productsMonthWiseData.map((item, idx) => {
                                    const spacing = 800 / productsMonthWiseData.length;
                                    const x = (idx * spacing) + (spacing / 2);
                                    return (
                                        <g key={`grid-v-${idx}`}>
                                            <line x1={x} y1="0" x2={x} y2="280" stroke="#F3F4F6" strokeDasharray="4 4" strokeWidth="1.5" />
                                            <text x={x} y="315" textAnchor="middle" className="text-[14px] font-bold fill-gray-900 font-['Outfit']">{item.label}</text>
                                        </g>
                                    );
                                })}

                                {productsMonthWiseData.map((item, idx) => {
                                    const barWidth = 32;
                                    const spacing = 800 / productsMonthWiseData.length;
                                    const x = (idx * spacing) + (spacing / 2) - (barWidth / 2);
                                    const maxH = 220;
                                    const maxVal = Math.max(...productsMonthWiseData.map(d => d.count), 10) * 1.2;
                                    const hProducts = (item.count / maxVal) * maxH;
                                    const yBase = 280;

                                    return (
                                        <g key={`bar-${idx}`} className="group cursor-pointer">
                                            <rect x={x} y={yBase - hProducts} width={barWidth} height={hProducts} rx={barWidth / 4} fill="#0085db" className="transition-all duration-500 hover:fill-orange-700" />
                                        </g>
                                    );
                                })}
                            </svg>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col gap-6">
                    <div className="bg-[#0085db] rounded-[2rem] p-7 shadow-xl border border-orange-500 relative overflow-hidden group">
                        <div className="absolute inset-0 opacity-10 pointer-events-none" style={{
                            backgroundImage: `linear-gradient(#fff 1.5px, transparent 1.5px), linear-gradient(90deg, #fff 1.5px, transparent 1.5px)`,
                            backgroundSize: '40px 40px'
                        }}></div>

                        <div className="relative z-10">
                            <div className="flex justify-between items-start mb-10">
                                <div>
                                    <h2 className="text-2xl font-bold text-white leading-tight mb-1">Invoice Status</h2>
                                    <p className="text-orange-100 text-sm font-bold opacity-80 font-['Outfit']">Payment Breakdown</p>
                                </div>
                            </div>

                            {/* Gauge — text inside SVG instead of absolute overlay */}
                            <div className="w-full relative mt-4 px-2">
                                <svg viewBox="0 0 120 80" className="w-full h-auto overflow-visible">
                                    {/* Gauge lines */}
                                    {Array.from({ length: 20 }).map((_, i) => (
                                        <line
                                            key={i}
                                            x1="12" y1="60" x2="26" y2="60"
                                            stroke={i < (20 * completionPercentage / 100) ? "#FFFFFF" : "rgba(255,255,255,0.2)"}
                                            strokeWidth="3.5" strokeLinecap="round"
                                            transform={`rotate(${i * (180 / 19)}, 60, 60)`}
                                            className="transition-all duration-700"
                                        />
                                    ))}

                                    {/* Percentage text — inside SVG so it scales with the gauge */}
                                    <text
                                        x="60"
                                        y="64"
                                        textAnchor="middle"
                                        fill="white"
                                        fontSize="14"
                                        fontWeight="800"
                                        fontFamily="Outfit, sans-serif"
                                        letterSpacing="-0.5"
                                    >
                                        {completionPercentage}%
                                    </text>

                                    {/* "Paid" label */}
                                    <text
                                        x="60"
                                        y="80"
                                        textAnchor="middle"
                                        fill="rgba(255,237,213,0.9)"
                                        fontSize="7"
                                        fontWeight="700"
                                        fontFamily="Outfit, sans-serif"
                                    >
                                        Paid
                                    </text>
                                </svg>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-[2rem] p-6 shadow-sm border border-gray-100 flex-1">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-gray-900">Recent Activities</h2>
                        </div>

                        {recentActivities.map((activity) => (
                            <div
                                key={activity.id}
                                onClick={() => navigate('/supplier_catalog')}
                                className="flex items-center gap-4 group cursor-pointer hover:bg-gray-50 p-2 rounded-2xl transition-all border border-transparent hover:border-gray-100"
                            >
                                <div className="w-14 h-14 rounded-2xl bg-gray-50 p-1 bg-white shadow-sm border border-gray-100 overflow-hidden flex-shrink-0">
                                    <img
                                        src={activity.image.startsWith('http') ? activity.image : `${API_BASE}/${activity.image.replace(/^\//, '')}`}
                                        alt={activity.name}
                                        className="w-full h-full object-contain mix-blend-multiply transition-transform group-hover:scale-110"
                                    />
                                </div>
                                <div className="flex-1">
                                    <div className="flex justify-between items-start">
                                        <h3 className="text-sm font-bold text-gray-900 group-hover:text-[#0085db] transition-colors">{activity.name}</h3>
                                        <span className="text-xs font-bold text-gray-900">₹{formatNumber(activity.price)}</span>
                                    </div>
                                    <div className="flex justify-between items-center mt-1">
                                        <span className="text-[11px] text-gray-400 font-medium">{activity.date}</span>
                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${activity.status === 'Available' ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
                                            {activity.status}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </Box>
    );
};

export default React.memo(SupplierDashboard);
