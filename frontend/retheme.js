const fs = require('fs');
let content = fs.readFileSync('p:/Ninja/Inventory_management/frontend/src/pages/Dashboard.js', 'utf8');

// Banner
content = content.replace(/linear-gradient\(135deg, #1a2b4a 0%, #2563EB 100%\)/g, 'linear-gradient(135deg, #1e40af 0%, #2563EB 60%, #0ea5e9 100%)');
content = content.replace(/className=\"text-white\/80/g, 'className=\"text-white');
content = content.replace(/border-\[#06b6d4\] text-\[#06b6d4\] px-4 py-2 rounded-lg text-sm font-medium hover:bg-\[#06b6d4\]\/10/g, 'border-[#bfdbfe] text-[#bfdbfe] px-4 py-2 rounded-lg text-sm font-medium hover:bg-white/10');
content = content.replace(/fill=\"#06b6d4\" fillOpacity=\"0.8\"/g, 'fill=\"#60a5fa\" fillOpacity=\"1\"');
content = content.replace(/fill=\"#06b6d4\" fillOpacity=\"0.6\"/g, 'fill=\"#bfdbfe\" fillOpacity=\"1\"');
content = content.replace(/fill=\"#06b6d4\" fillOpacity=\"0.9\"/g, 'fill=\"#0ea5e9\" fillOpacity=\"1\"');
content = content.replace(/fill=\"#06b6d4\" fillOpacity=\"0.5\"/g, 'fill=\"#bfdbfe\" fillOpacity=\"0.6\"');
content = content.replace(/stroke=\"#f97316\"/g, 'stroke=\"#ffffff\"');

// General updates
content = content.replace(/const COLORS = \['#2563EB', '#06b6d4', '#f97316', '#8b5cf6'\];/g, "const COLORS = ['#2563EB', '#3b82f6', '#0ea5e9', '#bfdbfe'];");
content = content.replace(/const DEPT_COLORS = \['#f97316', '#06b6d4', '#2563EB', '#8b5cf6', '#ef4444'\];/g, "const DEPT_COLORS = ['#2563EB', '#3b82f6', '#0ea5e9', '#60a5fa', '#1e40af'];");

content = content.replace(/return '#2563EB';\s+if \(d.includes\('marketing'\)\) return '#f97316';\s+if \(d.includes\('it support'\)\) return '#06b6d4';\s+if \(d.includes\('hr'\)\) return '#8b5cf6';\s+if \(d.includes\('logistics'\)\) return '#ef4444';\s+return '#10b981';/g, "return '#2563EB';\n    if (d.includes('marketing')) return '#1e40af';\n    if (d.includes('it support')) return '#0ea5e9';\n    if (d.includes('hr')) return '#3b82f6';\n    if (d.includes('logistics')) return '#60a5fa';\n    return '#2563EB';");

// Hover row background
content = content.replace(/hover:bg-\[#f8fafc\]/g, 'hover:bg-[#eff6ff]');

// Table Header texts
content = content.replace(/text-\[#94a3b8\]/g, 'text-[#64748b]');
content = content.replace(/text-gray-500/g, 'text-[#64748b]');

// Text mute
content = content.replace(/<p className=\"text-\[12px\] text-\[#64748b\] mb-1 font-medium\">/g, '<p className=\"text-[12px] text-[#64748b] mb-1 font-medium\">');

// Grid line
content = content.replace(/stroke=\"#f1f5f9\"/g, 'stroke=\"#e2e8f0\"');

// Border dividers
content = content.replace(/border-\[#f1f5f9\]/g, 'border-[#e2e8f0]');

// In Review Badge
content = content.replace(/border-\[#c4b5fd\] text-\[#8b5cf6\] bg-\[#faf5ff\]/g, 'border-[#bfdbfe] text-[#0ea5e9] bg-[#f0f9ff]');

// KPIs
content = content.replace(/bg-\[#dbeafe\] text-\[#2563EB\] shrink-0\">\s*<FiUsers/g, 'bg-[#eff6ff] text-[#2563EB] shrink-0\">\n                 <FiUsers');
content = content.replace(/bg-\[#ede9fe\] text-\[#8b5cf6\] shrink-0\">\s*<FiShoppingBag/g, 'bg-[#eff6ff] text-[#0ea5e9] shrink-0\">\n                 <FiShoppingBag');
content = content.replace(/bg-\[#fef9c3\] text-\[#ca8a04\]/g, 'bg-[#dbeafe] text-[#2563EB]');

// PO Trend Chart bars
content = content.replace(/dataKey=\"val2\" name=\"Budget\" fill=\"#06b6d4\"/g, 'dataKey=\"val2\" name=\"Budget\" fill=\"#bfdbfe\"');

// Background of track in Dept table
content = content.replace(/bg-\[#f1f5f9\] rounded-\[3px\] overflow-hidden mb-1\.5/g, 'bg-[#e2e8f0] rounded-[3px] overflow-hidden mb-1.5');

// Update hover class base
content = content.replace(/hover:shadow-\[0_4px_12px_rgba\(37,99,235,0\.15\)\]/g, 'hover:shadow-[0_4px_16px_rgba(37,99,235,0.18)]');

fs.writeFileSync('p:/Ninja/Inventory_management/frontend/src/pages/Dashboard.js', content, 'utf8');
console.log('Update Success');
