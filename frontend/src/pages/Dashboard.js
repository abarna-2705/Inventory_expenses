import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Box, Skeleton, Tooltip as MuiTooltip, Switch, FormControlLabel } from '@mui/material';
import { MOCK_DASHBOARD_DATA } from '../utils/mockDashboardData';
import { fetchDashboardData, toggleMockMode } from '../store/slices/dashboardSlice';
import {
   Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer,
   PieChart, Pie, Cell, ComposedChart, AreaChart, Area
} from 'recharts';
import { FiUsers, FiAlertTriangle, FiShoppingBag, FiMoreHorizontal, FiCheckCircle, FiDollarSign, FiClock, FiChevronDown, FiChevronUp, FiX } from 'react-icons/fi';
import { getInitials } from '../utils/avatar';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { createPortal } from 'react-dom';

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
            style={{ background: 'white' }} />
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
   if (num >= 10000000) return `Rs.${(num / 10000000).toFixed(2)}Cr`;
   if (num >= 100000) return `Rs.${(num / 100000).toFixed(2)}L`;
   if (num >= 1000) return `Rs.${(num / 1000).toFixed(1)}k`;
   return `Rs.${num.toFixed(0)}`;
};

const formatCurrencyINR = (value) => `Rs.${(Number(value) || 0).toFixed(2)}`;

const getGreeting = () => {
   const hour = new Date().getHours();
   if (hour < 12) return 'Good Morning';
   if (hour < 17) return 'Good Afternoon';
   return 'Good Evening';
};

const getGreetingEmoji = () => {
   const hour = new Date().getHours();
   if (hour < 12) return '😊';
   if (hour < 17) return '😊';
   return '😊';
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

const StatusTooltip = ({ active, payload }) => {
   if (active && payload && payload.length) {
      return (
         <div className="bg-white p-3 shadow-card rounded-xl border-none font-medium text-xs">
            {payload.map((entry, index) => (
               <p key={index} className="mb-1 last:mb-0" style={{ color: entry.color || '#3d5af1' }}>
                  {entry.name}: {formatNumber(entry.value)} Units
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
   const heroVideoRef = useRef(null);
   const {
      overview,
      inventorySummary,
      procurementSummary,
      monthlyAnalytics,
      departmentSpending,
      quickStats,
      recentAssets,
      monthlyReceivedProducts,
      mockMode
   } = useSelector((state) => state.dashboard);
   const { user } = useSelector((state) => state.auth);

   const [year, setYear] = useState(new Date().getFullYear().toString());
   const [searchDept, setSearchDept] = useState('');
   const [selectedReceivedMonth, setSelectedReceivedMonth] = useState('');
   const [expandedRow, setExpandedRow] = useState(null);
   const [pdfModalOpen, setPdfModalOpen] = useState(false);
   const [pdfUrl, setPdfUrl] = useState(null);
   const [pdfLoading, setPdfLoading] = useState(false);
   const [pdfFileName, setPdfFileName] = useState('');

   // Force mockMode to false to only show live data as requested
   const effectiveMockMode = false;

   useEffect(() => {
      dispatch(fetchDashboardData(year));
   }, [dispatch, year]);

   useEffect(() => {
      if (!heroVideoRef.current) return;
      heroVideoRef.current.currentTime = 0;
      const playPromise = heroVideoRef.current.play();
      if (playPromise && typeof playPromise.catch === 'function') {
         playPromise.catch(() => { });
      }
   }, []);

   const overviewKpis = effectiveMockMode ? MOCK_DASHBOARD_DATA.overview.kpis : (overview?.kpis || {});
   const procurementData = effectiveMockMode ? MOCK_DASHBOARD_DATA.procurementSummary.data : (procurementSummary?.data || {});
   const quickStatsData = effectiveMockMode ? MOCK_DASHBOARD_DATA.quickStats.data : (quickStats?.data || { today: {}, thisMonth: {} });

   const supplierCount = overviewKpis.totalSuppliers || 0;
   const lowStockCount = overviewKpis.lowStockItems || 0;
   const pendingPOCount = overviewKpis.activePurchaseOrders || 0;
   const totalApprovedPOValue = overviewKpis.totalApprovedPOValue || 0;
   const totalPOValue = procurementData.totalAmount || 0;

   const receivedProductsByMonth = useMemo(() => {
      const rawData = monthlyReceivedProducts?.data || [];
      const monthGroups = rawData.reduce((acc, item) => {
         const month = item.month || 'Unknown';
         const status = String(item.status || 'PENDING').toUpperCase();
         const count = Number(item.count) || 0;

         if (!acc[month]) {
            acc[month] = {
               month,
               DELIVERED: 0,
               PENDING: 0,
               REJECTED: 0,
               total: 0,
            };
         }

         if (status === 'DELIVERED' || status === 'PENDING' || status === 'REJECTED') {
            acc[month][status] += count;
            acc[month].total += count;
         }

         return acc;
      }, {});

      return Object.values(monthGroups).sort((a, b) => a.month.localeCompare(b.month));
   }, [monthlyReceivedProducts]);


   const openAssetPdf = (asset) => {
      setPdfModalOpen(true);
      setPdfLoading(true);

      try {
         const doc = new jsPDF({ unit: 'pt', format: 'a4' });
         const pageWidth = doc.internal.pageSize.getWidth();
         const pageHeight = doc.internal.pageSize.getHeight();
         const marginX = 40;
         const colGap = 20;
         const colWidth = (pageWidth - marginX * 2 - colGap) / 2;
         let y = 40;

         const checkPageBreak = (needed) => {
            if (y + needed > pageHeight - 40) {
               doc.addPage();
               y = 40;
            }
         };

         const sectionTitle = (title) => {
            checkPageBreak(40);
            doc.setFillColor(0, 86, 179);
            doc.rect(marginX, y, 4, 18, 'F');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(13);
            doc.setTextColor(20, 20, 20);
            doc.text(title, marginX + 14, y + 14);
            y += 34;
         };

         // Returns the number of lines a field will take (for row height calc)
         const measureField = (x, value, opts = {}) => {
            if (opts.badge || opts.link) return 1;
            const lines = doc.splitTextToSize(String(value ?? 'N/A'), colWidth - 4);
            return lines.length;
         };

         const drawField = (x, label, value, opts = {}) => {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.5);
            doc.setTextColor(140, 140, 140);
            doc.text(label.toUpperCase(), x, y);

            if (opts.badge) {
               const text = String(value ?? 'N/A');
               doc.setFont('helvetica', 'bold');
               doc.setFontSize(10);
               const badgeW = doc.getTextWidth(text) + 16;
               doc.setFillColor(255, 236, 200);
               doc.roundedRect(x, y + 6, badgeW, 18, 4, 4, 'F');
               doc.setTextColor(180, 120, 0);
               doc.text(text, x + 8, y + 19);
            } else if (opts.link) {
               doc.setFont('helvetica', 'normal');
               doc.setFontSize(11);
               doc.setTextColor(0, 86, 179);
               doc.textWithLink('View', x, y + 18, { url: opts.link });
               doc.setDrawColor(0, 86, 179);
               const w = doc.getTextWidth('View');
               doc.line(x, y + 20, x + w, y + 20);
            } else {
               doc.setFont('helvetica', 'normal');
               doc.setFontSize(11);
               doc.setTextColor(30, 30, 30);
               const lines = doc.splitTextToSize(String(value ?? 'N/A'), colWidth - 4);
               doc.text(lines, x, y + 18);
            }
         };

         // Draws a row of 1-2 fields, sizing row height to the taller of the two
         const fieldRow = (left, right) => {
            const leftLines = measureField(marginX, left[1], left[2] || {});
            const rightLines = right ? measureField(marginX + colWidth + colGap, right[1], right[2] || {}) : 1;
            const maxLines = Math.max(leftLines, rightLines);
            const rowHeight = 30 + (maxLines - 1) * 13; // base height + extra per wrapped line

            checkPageBreak(rowHeight);
            drawField(marginX, left[0], left[1], left[2] || {});
            if (right) drawField(marginX + colWidth + colGap, right[0], right[1], right[2] || {});
            y += rowHeight;
         };

         const docLink = (val) => (val ? val : null);

         sectionTitle('Asset Details');
         fieldRow(['Asset Type', asset.assets_type], ['Asset Code', asset.assets_code]);
         fieldRow(
            ['Category', asset.category_name || asset.category_id],
            ['Asset Document', docLink(asset.assets_document) || 'N/A', { link: docLink(asset.assets_document) }]
         );
         fieldRow(['Model', asset.model], ['Brand', asset.brand]);
         fieldRow(['Status', asset.status, { badge: true }]);
         y += 10;

         sectionTitle('Users Details');
         fieldRow(
            ['Assigned To', asset.assigned_to_name || asset.assigned_to],
            ['Department', asset.department_name || asset.department]
         );
         fieldRow(['Assigned By', asset.assigned_by], ['Location', asset.station_name || asset.location]);
         y += 10;

         sectionTitle('Purchasing & Warranty');
         fieldRow(
            ['Purchase Date', asset.purchase_date ? new Date(asset.purchase_date).toLocaleDateString('en-GB') : 'N/A'],
            ['Purchase Cost', `Rs. ${Number(asset.purchase_cost || 0).toLocaleString('en-IN')}`]
         );
         fieldRow(['Purchased By', asset.purchased_by], ['Vendor & Suppliers', asset.vendor_supplier]);
         fieldRow(
            ['Billing Document', docLink(asset.billing_document) || 'N/A', { link: docLink(asset.billing_document) }],
            ['Warranty Document', docLink(asset.warranty_document) || 'N/A', { link: docLink(asset.warranty_document) }]
         );
         fieldRow(['Has Warranty?', asset.warranty_details || 'No']);

         const pageCount = doc.internal.getNumberOfPages();
         for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setTextColor(160, 160, 160);
            doc.text(`Generated on ${new Date().toLocaleString()} • Page ${i} of ${pageCount}`, marginX, pageHeight - 20);
         }

         const blob = doc.output('blob');
         setPdfUrl(URL.createObjectURL(blob));
         setPdfFileName(`asset-${asset.assets_code || asset.id}.pdf`);
      } catch (err) {
         console.error('Failed to generate asset PDF', err);
      } finally {
         setPdfLoading(false);
      }
   };

   const closePdfModal = () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
      setPdfUrl(null);
      setPdfModalOpen(false);
   };


   useEffect(() => {
      if (receivedProductsByMonth.length === 0) {
         if (selectedReceivedMonth) setSelectedReceivedMonth('');
         return;
      }

      const latestMonth = receivedProductsByMonth[receivedProductsByMonth.length - 1].month;
      const hasSelectedMonth = receivedProductsByMonth.some((m) => m.month === selectedReceivedMonth);

      if (!selectedReceivedMonth || !hasSelectedMonth) {
         setSelectedReceivedMonth(latestMonth);
      }
   }, [receivedProductsByMonth, selectedReceivedMonth]);

   const selectedMonthStatus = useMemo(() => {
      return receivedProductsByMonth.find((m) => m.month === selectedReceivedMonth) || null;
   }, [receivedProductsByMonth, selectedReceivedMonth]);

   const donutChartData = useMemo(() => {
      if (!selectedMonthStatus) return [];

      return [
         { name: 'Delivered', value: selectedMonthStatus.DELIVERED || 0, key: 'DELIVERED' },
         { name: 'Pending', value: selectedMonthStatus.PENDING || 0, key: 'PENDING' },
         { name: 'Rejected', value: selectedMonthStatus.REJECTED || 0, key: 'REJECTED' },
      ].filter((item) => item.value > 0);
   }, [selectedMonthStatus]);

   const barChartData = useMemo(() => {
      const poCosts = monthlyAnalytics?.data?.poCosts || [];
      if (poCosts.length === 0) return [];

      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

      return poCosts.map(item => ({
         name: monthNames[parseInt(item.month) - 1] || item.month,
         approvedPOAmount: Number(item.totalNetAmount || item.totalSpent || item.totalValue) || 0,
      }));
   }, [monthlyAnalytics]);

   const recentPRs = useMemo(() => {
         const raw = procurementData.recentPRs || procurementData.pendingPRs || [];
         return raw.slice(0, 5).map(pr => ({
            id: pr.id,
            // Sequelize returns camelCase: prNumber (from field pr_number)
            prNumber: pr.prNumber || pr.pr_number || `#${pr.id}`,
            deptName: pr.department || pr.requester?.department || 'N/A',
            // Try all possible amount fields in priority order
            amount: pr.finalApprovedAmount || pr.quotePrice || pr.totalAmount || pr.total_amount || 0,
            desc: pr.title || pr.justification || pr.description || 'Purchase Request',
            status: pr.status || 'DRAFT',
            createdAt: pr.created_at || pr.createdAt,
            _raw: pr
         }));
   }, [procurementData]);

   const orderedPOs = useMemo(() => {
      const rawPOs = procurementData.recentPOs || [];
      const allowedStatuses = ['ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED'];

      const getPOAmount = (po) => {
         const direct = Number(
            po?.totalAmount
            || po?.total_amount
            || po?.netAmount
            || po?.finalApprovedAmount
            || 0
         );
         if (direct > 0) return direct;

         const items = Array.isArray(po?.items) ? po.items : [];
         return items.reduce((sum, item) => {
            const lineTotal = Number(
               item?.totalAmount
               || item?.amount
               || ((Number(item?.quantity) || 0) * (Number(item?.unitPrice) || Number(item?.unit_price) || 0))
               || 0
            );
            return sum + lineTotal;
         }, 0);
      };

      return rawPOs
         .filter((po) => allowedStatuses.includes(String(po?.status || '').toUpperCase()))
         .map((po) => {
            const requesterName = `${po?.requester?.firstName || po?.orderedBy?.firstName || ''} ${po?.requester?.lastName || po?.orderedBy?.lastName || ''}`.trim() || 'N/A';
            const supplierName = po?.supplier?.name || po?.orderTo?.name || po?.OrderTo || po?.orderToName || 'N/A';
            const departmentName = po?.requester?.department || po?.orderedBy?.department || po?.department || 'N/A';

            const itemNames = (Array.isArray(po?.items) ? po.items : [])
               .map((item) => item?.itemDescription || item?.item_description || item?.description || item?.name || '')
               .map((name) => String(name).trim())
               .filter(Boolean);

            const itemsSummary = itemNames.length === 0
               ? 'N/A'
               : itemNames.length <= 2
                  ? itemNames.join(', ')
                  : `${itemNames.slice(0, 2).join(', ')} +${itemNames.length - 2} more`;

            return {
               poNumber: po?.poNumber || po?.po_number || `PO-${po?.id || 'N/A'}`,
               supplier: supplierName,
               requester: requesterName,
               department: departmentName,
               status: String(po?.status || 'ORDERED').replace(/_/g, ' '),
               date: po?.orderDate || po?.created_at || po?.createdAt,
               amount: getPOAmount(po),
               itemsSummary,
            };
         });
   }, [procurementData]);

      // Role-based helpers
      const roleStr = (user?.role || '').toUpperCase();
      const isStaff = roleStr === 'STAFF';
      const isManager = roleStr === 'MANAGER';
      const isAdminOrCeo = roleStr === 'ADMIN' || roleStr === 'CEO';
      const isAccountsManager = isManager && ((user?.department || '').toUpperCase().includes('ACCOUNT') || (user?.department || '').toUpperCase().includes('FINANCE'));

      const getRequesterId = (obj) => {
         return Number(obj?.requester?.id || obj?.requester_id || obj?.created_by || obj?.createdBy || obj?.created_by_id || obj?.requesterId || 0) || 0;
      };

      const getRequesterDepartment = (obj) => {
         return (obj?.department || obj?.requester?.department || obj?.department_name || '').toString();
      };

      // Filter recent PRs according to role
      const filteredRecentPRs = useMemo(() => {
         const raw = procurementData.recentPRs || procurementData.pendingPRs || [];
         const mapped = raw.map(pr => ({
            id: pr.id,
            prNumber: pr.prNumber || pr.pr_number || `#${pr.id}`,
            deptName: pr.department || pr.requester?.department || 'N/A',
            amount: pr.finalApprovedAmount || pr.quotePrice || pr.totalAmount || pr.total_amount || 0,
            desc: pr.title || pr.justification || pr.description || 'Purchase Request',
            status: pr.status || 'DRAFT',
            createdAt: pr.created_at || pr.createdAt,
            _raw: pr
         }));

         if (isAdminOrCeo || isAccountsManager) return mapped.slice(0, 5);

         if (isStaff) {
            return mapped.filter(p => getRequesterId(p._raw) === Number(user?.id)).slice(0, 5);
         }

         if (isManager) {
            // manager: own PRs + PRs from same department
            return mapped.filter(p => {
               const rid = getRequesterId(p._raw);
               const dept = (getRequesterDepartment(p._raw) || '').toLowerCase();
               return rid === Number(user?.id) || (dept && dept === (user?.department || '').toLowerCase());
            }).slice(0, 5);
         }

         return mapped.slice(0, 5);
      }, [procurementData, user, isStaff, isManager, isAdminOrCeo, isAccountsManager]);

      // Filter recent assets according to role
      const filteredRecentAssets = useMemo(() => {
         const rawAssets = (recentAssets?.data || []);
         if (isAdminOrCeo || isAccountsManager) return rawAssets;

         if (isStaff) {
            return rawAssets.filter(a => Number(a.created_by || a.added_by || a.createdBy || a.assigned_by) === Number(user?.id));
         }

         if (isManager) {
            return rawAssets.filter(a => {
               const dept = (a.department_name || a.department || (a.assigned_to_department) || '').toString().toLowerCase();
               return dept === (user?.department || '').toLowerCase() || Number(a.created_by || a.added_by || a.createdBy || a.assigned_by) === Number(user?.id);
            });
         }

         return rawAssets;
      }, [recentAssets, user, isAdminOrCeo, isAccountsManager, isStaff, isManager]);

      // Filter ordered POs for charts/reports
      const filteredOrderedPOs = useMemo(() => {
         if (isAdminOrCeo || isAccountsManager) return orderedPOs;
         if (isStaff) return orderedPOs.filter(po => Number(po.requester?.id || 0) === Number(user?.id) || Number(po.requesterId || 0) === Number(user?.id));
         if (isManager) return orderedPOs.filter(po => (po.department || '').toLowerCase() === (user?.department || '').toLowerCase() || Number(po.requester?.id || 0) === Number(user?.id));
         return orderedPOs;
      }, [orderedPOs, user, isAdminOrCeo, isAccountsManager, isStaff, isManager]);

   const openOrderedPOPdfPreview = () => {
      const previewWindow = window.open('', '_blank');
      if (!previewWindow) return;

      previewWindow.document.title = 'Ordered PO Report';
      previewWindow.document.body.innerHTML = '<p style="font-family: sans-serif; padding: 16px;">Preparing ordered PO report...</p>';

      const rows = [...filteredOrderedPOs].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
      const total = rows.reduce((sum, po) => sum + Number(po.amount || 0), 0);

      const doc = new jsPDF('p', 'mm', 'a4');
      doc.setFontSize(17);
      doc.setTextColor(0, 133, 219);
      doc.setFont(undefined, 'bold');
      doc.text('Ordered Purchase Orders Report', 105, 16, { align: 'center' });

      doc.setFontSize(10);
      doc.setTextColor(31, 41, 55);
      doc.setFont(undefined, 'normal');
      doc.text(`Generated on: ${new Date().toLocaleString('en-IN')}`, 105, 23, { align: 'center' });

      doc.setDrawColor(200);
      doc.rect(14, 28, 182, 24);

      doc.setFont(undefined, 'bold');
      doc.text('Total Ordered PO Value:', 20, 38);
      doc.text('No. of POs:', 20, 45);
      doc.setFont(undefined, 'normal');
      doc.text(formatCurrencyINR(total), 68, 38);
      doc.text(String(rows.length), 68, 45);

      autoTable(doc, {
         startY: 58,
         head: [['PO Number', 'Order Date', 'Supplier', 'Department', 'Items', 'Status', 'Amount']],
         body: rows.map((po) => {
            const d = new Date(po.date);
            const dateText = Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString('en-IN');
            return [
               po.poNumber,
               dateText,
               po.supplier,
               po.department,
               po.itemsSummary,
               po.status,
               formatCurrencyINR(po.amount),
            ];
         }),
         foot: [['TOTAL', '', '', '', '', '', formatCurrencyINR(total)]],
         headStyles: { fillColor: [26, 86, 219], textColor: 255 },
         footStyles: { fillColor: [239, 246, 255], textColor: [26, 86, 219], fontStyle: 'bold' },
         styles: { fontSize: 8.7, cellPadding: 2 },
         theme: 'striped',
         margin: { left: 14, right: 14 },
         columnStyles: {
            6: { halign: 'right', fontStyle: 'bold' },
         },
      });

      const blob = doc.output('blob');
      const url = URL.createObjectURL(blob);
      previewWindow.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60000);
   };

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
   const STATUS_COLORS = {
      DELIVERED: '#0085db',
      PENDING: '#f59e0b',
      REJECTED: '#ef4444',
   };

   const filteredDeptSpending = deptSpending.filter(d =>
      d.department && d.department.toLowerCase().includes(searchDept.toLowerCase())
   );

   const totalSpend = deptSpending.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0) || 1;

   const getStatusBadge = (status) => {
      const map = {
         'DRAFT': { border: 'border-gray-200', text: 'text-gray-500', bg: 'bg-gray-50', label: 'Draft' },
         'SUBMITTED': { border: 'border-[#b2c0ff]', text: 'text-[#3d5af1]', bg: 'bg-[#e8ecff]', label: 'Submitted' },
         'APPROVED': { border: 'border-[#b9f5d0]', text: 'text-[#1a9652]', bg: 'bg-[#eafaf1]', label: 'Approved' },
         'REJECTED': { border: 'border-[#ffcdd2]', text: 'text-[#ff1744]', bg: 'bg-[#fff0f0]', label: 'Rejected' },
         'CONVERTED': { border: 'border-[#ffe0b2]', text: 'text-[#e65100]', bg: 'bg-[#fff8f0]', label: 'Converted' },
         'QUOTE_APPROVED': { border: 'border-[#c5caf7]', text: 'text-[#6979f8]', bg: 'bg-[#f0f2ff]', label: 'Quote Approved' },
      };
      const style = map[status] || map['DRAFT'];
      return <span className={`border ${style.border} ${style.text} ${style.bg} text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-md`}>{style.label}</span>;
   };

   const handleYearChange = (e) => {
      setYear(e.target.value);
   };

   const handleRowClick = (index) => {
      if (window.innerWidth < 768) {
         setExpandedRow(expandedRow === index ? null : index);
      } else {
         navigate('/assets');
      }
   };

   const isLoading = overview.loading || inventorySummary.loading || procurementSummary.loading || quickStats.loading;
   const cardBaseClasses = "bg-white rounded-card shadow-card hover:shadow-card-hover transition-all duration-200 p-5 md:p-6 cursor-pointer transform hover:-translate-y-0.5";

   if (isLoading && !overviewKpis.totalApprovedPOValue && !overviewKpis.totalInventoryValue) {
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
      <div className="p-4 md:p-6 bg-page min-h-screen" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>

         {/* Toggle & Title Row */}
         <div className="flex justify-between items-center mb-6">
            <div>
               <div className="flex items-center gap-3 mb-1">
                  <div className="w-1 h-7 rounded-full" style={{ background: 'linear-gradient(180deg, #5D87FF, #0085db)' }} />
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
                  style={{ background: 'radial-gradient(circle, #5D87FF 0%, transparent 70%)', filter: 'blur(30px)', opacity: 0.15 }} />
               <div className="absolute bottom-[-20px] left-[60%] w-[100px] h-[100px] rounded-full pointer-events-none"
                  style={{ background: 'radial-gradient(circle, #00a3ff 0%, transparent 70%)', filter: 'blur(25px)', opacity: 0.12 }} />

               <div className="relative z-10 w-full md:w-3/5 text-center md:text-left">
                  <div className="flex items-center gap-3 mb-4 justify-center md:justify-start">
                     <div className="w-11 h-11 rounded-full overflow-hidden ring-2 ring-white shadow-md"
                        style={{ background: 'linear-gradient(135deg, #5D87FF, #0085db)' }}>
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
                           {quickStatsData.today?.todayReceivedProducts || 0}
                        </p>
                        <p className="text-muted text-[11px] font-bold uppercase tracking-wider">Today Product</p>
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
                View Full Analytics Ã¢â€ â€™
              </button> */}
               </div>

               <div className="hidden md:block absolute right-0 bottom-0 z-0 w-1/2 h-full pointer-events-none">
                  <div className="relative w-full h-full transform transition-all duration-500 hover:scale-105">
                     {/* <video
                              ref={heroVideoRef}
                              src={hiAnimationVideo}
                              autoPlay
                              muted
                              playsInline
                              className="w-full h-full object-contain object-right-bottom"
                           /> */}
                     <img
                        src="/assets/welcome-illustration.png"
                        alt="Welcome Illustration"
                        className="w-full h-full object-contain object-right-bottom"
                     />
                  </div>
               </div>
            </div>

            {/* Key Insights */}
            <div className={`${cardBaseClasses} h-full !pb-8`} onClick={openOrderedPOPdfPreview}
               style={{
                  background: 'linear-gradient(145deg, #ffffff 0%, #f8faff 100%)',
                  border: '1px solid rgba(93,135,255,0.1)'
               }}>
               <div className="flex justify-between items-center mb-6">
                  <div className="flex items-center gap-2">
                     <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #5D87FF, #0085db)' }}>
                        <FiDollarSign size={15} className="text-white" />
                     </div>
                     <h3 className="font-bold text-[#1e293b] text-[18px]">Key Insights</h3>
                  </div>
                  <button className="text-[#64748b] hover:text-[#1e293b] transition-colors"><FiMoreHorizontal size={22} /></button>
               </div>

               <div className="mb-6">
                  <p className="text-[#64748b] text-[13px] font-semibold mb-1 uppercase tracking-wider">Total Purchase Order Value</p>
                  <div className="flex items-baseline gap-3">
                     <h2 className="text-[34px] font-extrabold text-[#1e293b] leading-tight tabular-nums">{formatCurrencyCompact(totalApprovedPOValue)}</h2>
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
                                    backgroundColor: COLORS[i % 5],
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
                     <p className="text-muted text-[12px]">Approved PO Amount Month-wise</p>
                  </div>
                  <div className="flex items-center gap-3">
                     <div className="hidden sm:flex gap-4 text-[10px] font-bold uppercase tracking-wider text-muted">
                        <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-sm bg-brand"></div> Approved PO Amount</div>
                     </div>
                     <select
                        className="text-xs font-bold border-none bg-brand-pale text-brand rounded-lg px-3 py-1.5 focus:outline-none"
                        value={year}
                        onChange={handleYearChange}
                     >
                        {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map(y => (<option key={y} value={String(y)}>{y}</option>))}
                     </select>
                  </div>
               </div>
               <div className="h-[280px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                     <ComposedChart data={barChartData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                        <CartesianGrid vertical={false} stroke="#eef0f8" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#8c9ab0', fontSize: 11, fontWeight: 500 }} dy={10} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#8c9ab0', fontSize: 11, fontWeight: 500 }} tickFormatter={(v) => `Rs.${v / 1000}k`} />
                        <Tooltip cursor={{ fill: 'rgba(232,236,255,0.4)', radius: [6, 6, 0, 0] }} content={<CustomTooltip />} />
                        <Bar dataKey="approvedPOAmount" name="Approved PO Amount" fill="#0085db" radius={[6, 6, 0, 0]} barSize={28} />
                     </ComposedChart>
                  </ResponsiveContainer>
               </div>
            </div>

            {/* Doughnut Chart */}
            <div className="bg-white rounded-card shadow-card p-6 flex flex-col transition-all hover:shadow-card-hover">
               <div className="flex justify-between items-center mb-6">
                  <h3 className="font-bold text-card-text text-[15px]">Month-wise Product Received</h3>
                  <div className="flex items-center gap-2">
                     <select
                        className="text-xs font-bold border-none bg-brand-pale text-brand rounded-lg px-3 py-1.5 focus:outline-none"
                        value={selectedReceivedMonth}
                        onChange={(e) => setSelectedReceivedMonth(e.target.value)}
                     >
                        {receivedProductsByMonth.map((m) => (
                           <option key={m.month} value={m.month}>{m.month}</option>
                        ))}
                     </select>
                     <button className="text-muted"><FiMoreHorizontal size={20} /></button>
                  </div>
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
                        >
                           {donutChartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry.key] || COLORS[index % 5]} style={{ cursor: 'pointer' }} />
                           ))}
                        </Pie>
                        <Tooltip content={<StatusTooltip />} />
                     </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none translate-y-2">
                     <p className="text-[18px] font-bold text-card-text leading-tight">{selectedMonthStatus?.total || 0}</p>
                     <p className="text-[11px] font-bold text-muted uppercase tracking-[0.08em]">{selectedReceivedMonth || 'No Month'}</p>
                  </div>
               </div>
               <div className="mt-8 space-y-4">
                  {donutChartData.map((d, i) => (
                     <div key={i} className="flex justify-between items-center">
                        <div className="flex items-center gap-3">
                           <div className="w-3 h-3 rounded-full" style={{ backgroundColor: STATUS_COLORS[d.key] || COLORS[i % 5] }}></div>
                           <span className="text-[13px] font-semibold text-card-text">{d.name}</span>
                        </div>
                        <span className="text-[13px] font-bold text-card-text">{d.value} Units</span>
                     </div>
                  ))}
                  {donutChartData.length === 0 && (
                     <div className="text-[13px] font-medium text-muted">No product status data for the selected month.</div>
                  )}
               </div>
            </div>
         </div>

         {/* ROW 3: Connected KPI Stat Cards */}
         <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-5 mb-6">
            <ConnectedStatCard
               title={user?.role === 'STAFF' ? "Approved Products" : "Total Suppliers"}
               value={user?.role === 'STAFF' ? formatNumber(overviewKpis.approvedProductsCount || 0) : formatNumber(supplierCount)}
               subtitle={user?.role === 'STAFF' ? "Your Approved Items" : "Active Network"}
               icon={user?.role === 'STAFF' ? FiCheckCircle : FiUsers}
               onClick={() => navigate(user?.role === 'STAFF' ? '/procurement?status=approved' : '/all-suppliers')}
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
               subtitle="Active Orders"
               icon={FiShoppingBag}
               onClick={() => navigate('/procurement?status=pending')}
               themeIndex={2}
            />
         </div>

         {/* ROW 4: PR List + Dept Spending */}
         <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.6fr] gap-5 px-0.5">
            {/* PR List */}
            <div className="bg-white rounded-card shadow-card overflow-hidden flex flex-col transition-all hover:shadow-card-hover">
               <div className="p-3 sm:p-6 flex justify-between items-center border-b border-eef0f8">
                  <h3 className="font-bold text-card-text text-[15px]">
                     {user?.role === 'STAFF' ? 'MY RECENT PURCHASE REQUESTS' : 'RECENT PURCHASE REQUESTS'}
                  </h3>
                  <button onClick={() => navigate('/procurement')} className="text-xs font-bold text-brand hover:text-brand-light transition-colors">View All &rarr;</button>
               </div>
               <div className="divide-y divide-eef0f8">
                  {filteredRecentPRs.length > 0 ? filteredRecentPRs.map((pr, idx) => (
                     <div key={idx} className="p-3 sm:p-5 hover:bg-page transition-colors cursor-pointer flex items-center justify-between group" onClick={() => navigate(`/procurement/purchase-requests/${pr.id}`)}>
                        <div className="flex items-center gap-4">
                           <div className="w-10 h-10 rounded-full bg-brand-pale flex items-center justify-center overflow-hidden ring-2 ring-white shadow-sm">
                              <img src="/assets/DocPOOO.jpg" alt="Icon" className="w-full h-full object-cover" />
                           </div>
                           <div>
                              <h5 className="text-[13px] font-bold text-card-text group-hover:text-brand transition-colors">{pr.prNumber} - {pr.deptName}</h5>
                              <p className="text-muted text-[11px] font-medium truncate max-w-[160px]">{pr.desc}</p>
                           </div>
                        </div>
                        <div className="text-right">
                           <p className="text-[13px] font-bold text-card-text mb-1">{formatCurrencyCompact(pr.amount)}</p>
                           {getStatusBadge(pr.status)}
                        </div>
                     </div>
                  )) : (
                     <div className="p-8 text-center text-muted text-[13px] font-medium">No recent purchase requests</div>
                  )}
               </div>
            </div>

            {/* Recent Assets Table */}
            <div className="bg-white rounded-card shadow-card overflow-hidden transition-all hover:shadow-card-hover">
               <div className="p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-eef0f8">
                  <h3 className="font-bold text-card-text text-[15px]">RECENT ASSETS CREATED</h3>
                  <div className="relative w-full sm:w-64">
                     <input
                        type="text"
                        placeholder="Search Assets..."
                        className="w-full bg-brand-pale border border-brand/10 rounded-xl px-4 py-2 text-xs font-bold text-brand placeholder:text-brand/50 focus:bg-white transition-all outline-none"
                        value={searchDept}
                        onChange={(e) => setSearchDept(e.target.value)}
                     />
                  </div>
               </div>
               <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                     <thead>
                        <tr style={{ background: 'linear-gradient(135deg, #0056b3 0%, #0085db 60%, #00a3ff 100%)' }}>
                           <th className="px-4 py-3 md:px-6 md:py-4 text-[10px] uppercase tracking-[0.08em] font-black text-white">Asset Name</th>
                           <th className="hidden md:table-cell px-6 py-4 text-[10px] uppercase tracking-[0.08em] font-black text-white">Model</th>
                           <th className="px-4 py-3 md:px-6 md:py-4 text-[10px] uppercase tracking-[0.08em] font-black text-white">Location</th>
                           <th className="px-4 py-3 md:px-6 md:py-4 text-[10px] uppercase tracking-[0.08em] font-black text-white text-right">Cost</th>
                           <th className="table-cell md:hidden px-2 py-3 text-[10px] uppercase tracking-[0.08em] font-black text-white text-center w-10"></th>
                        </tr>
                     </thead>
                     <tbody className="divide-y divide-eef0f8">
                        {(filteredRecentAssets || []).filter(asset =>
                           (asset.assets_type || '').toLowerCase().includes(searchDept.toLowerCase()) ||
                           (asset.station_name || '').toLowerCase().includes(searchDept.toLowerCase())
                        ).map((asset, index) => {
                           const isExpanded = expandedRow === index;
                           return (
                              <React.Fragment key={index}>
                                 <tr
                                    className="hover:bg-page transition-colors cursor-pointer group"
                                    onClick={() => openAssetPdf(asset)}
                                 >
                                    <td className="px-4 py-3 md:px-6 md:py-4">
                                       <p className="text-[13px] font-bold text-card-text">{asset.assets_type}</p>
                                       <p className="text-[10px] text-muted font-bold uppercase">{asset.assets_code}</p>
                                    </td>
                                    <td className="hidden md:table-cell px-6 py-4">
                                       <p className="text-[13px] font-semibold text-card-text">{asset.model || asset.brand || 'N/A'}</p>
                                    </td>
                                    <td className="px-4 py-3 md:px-6 md:py-4">
                                       <p className="text-[13px] font-semibold text-card-text">{asset.station_name || asset.location || 'HO'}</p>
                                    </td>
                                    <td className="px-4 py-3 md:px-6 md:py-4 text-[13px] font-bold text-card-text text-right">
                                       {formatCurrencyCompact(Number(asset.purchase_cost) || 0)}
                                    </td>
                                    <td
                                       className="table-cell md:hidden px-2 py-3 text-center text-muted group-hover:text-brand transition-colors"
                                       onClick={(e) => {
                                          e.stopPropagation();
                                          setExpandedRow(isExpanded ? null : index);
                                       }}
                                    >
                                       {isExpanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                                    </td>
                                 </tr>
                                 {isExpanded && (
                                    <tr className="md:hidden bg-[#f8faff] border-b border-eef0f8">
                                       <td colSpan={5} className="px-4 py-3">
                                          <div className="space-y-2 text-xs">
                                             <div className="flex justify-between items-center py-1.5 border-b border-gray-100 last:border-0">
                                                <span className="text-muted font-bold uppercase tracking-wider text-[9px]">Model/Brand</span>
                                                <span className="font-semibold text-card-text">{asset.model || asset.brand || 'N/A'}</span>
                                             </div>
                                             <div className="flex justify-between items-center py-1.5 border-b border-gray-100 last:border-0">
                                                <span className="text-muted font-bold uppercase tracking-wider text-[9px]">Asset Code</span>
                                                <span className="font-semibold text-card-text">{asset.assets_code}</span>
                                             </div>
                                             <div className="flex justify-end pt-1">
                                                <button
                                                   onClick={(e) => {
                                                      e.stopPropagation();
                                                      openAssetPdf(asset);
                                                   }}
                                                   className="text-white px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all shadow-sm"
                                                   style={{
                                                      background: 'linear-gradient(135deg, #0056b3 0%, #0085db 60%, #00a3ff 100%)',
                                                   }}
                                                >
                                                   View Asset Details
                                                </button>
                                             </div>
                                          </div>
                                       </td>
                                    </tr>
                                 )}
                              </React.Fragment>
                           );  
                        })}
                     </tbody>
                  </table>
               </div>

               {pdfModalOpen && createPortal(
                  <div
                     className="fixed inset-0 z-[9999] bg-black/50 flex items-center justify-center p-0 sm:p-4"
                     onClick={closePdfModal}
                  >
                     <div
                        className="bg-white w-full h-full sm:h-[85vh] sm:max-w-4xl sm:rounded-xl flex flex-col shadow-card-hover"
                        onClick={(e) => e.stopPropagation()}
                     >
                        <div className="flex justify-between items-center p-4 border-b border-eef0f8 shrink-0">
                           <h3 className="font-bold text-card-text text-[15px]">Asset Details</h3>
                           <div className="flex items-center gap-3">
                              {pdfUrl && (
                                 <a
                                    href={pdfUrl}
                                    download={pdfFileName}
                                    className="text-[12px] font-bold text-brand hover:underline"
                                 >
                                    Download
                                 </a>
                              )}
                              <button onClick={closePdfModal} className="text-muted hover:text-card-text">
                                 <FiX size={20} />
                              </button>
                           </div>
                        </div>

                        <div className="flex-1 overflow-hidden">
                           {pdfLoading ? (
                              <div className="h-full flex items-center justify-center text-muted text-sm">
                                 Generating PDF...
                              </div>
                           ) : pdfUrl ? (
                              isIOSSafari() ? (
                                 <div className="h-full flex flex-col items-center justify-center gap-4 text-center px-6">
                                    <p className="text-muted text-sm">Preview isn't supported inline on Safari for iOS.</p>
                                    <a
                                       href={pdfUrl}
                                       target="_blank"
                                       rel="noopener noreferrer"
                                       className="text-white px-5 py-2.5 rounded-lg text-sm font-bold shadow-sm"
                                       style={{ background: 'linear-gradient(135deg, #0056b3 0%, #0085db 60%, #00a3ff 100%)' }}
                                    >
                                       Open PDF
                                    </a>
                                 </div>
                              ) : (
                                 <object
                                    data={`${pdfUrl}#toolbar=0&navpanes=0&scrollbar=1`}
                                    type="application/pdf"
                                    className="w-full h-full"
                                 >
                                    <div className="h-full flex flex-col items-center justify-center gap-4 text-center px-6">
                                       <p className="text-muted text-sm">Preview unavailable in this browser.</p>
                                       <a
                                          href={pdfUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="text-white px-5 py-2.5 rounded-lg text-sm font-bold shadow-sm"
                                          style={{ background: 'linear-gradient(135deg, #0056b3 0%, #0085db 60%, #00a3ff 100%)' }}
                                       >
                                          Open PDF
                                       </a>
                                    </div>
                                 </object>
                              )
                           ) : (
                              <div className="h-full flex items-center justify-center text-muted text-sm">
                                 Failed to load PDF
                              </div>
                           )}
                        </div>
                     </div>
                  </div >,
                  document.body
               )}
            </div >
         </div >
      </div >
   );
};

export const isIOSSafari = () => {
   const ua = window.navigator.userAgent;
   const isIOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document);
   const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
   return isIOS && isSafari;
};

export default Dashboard;


