import sys

file_path = "src/pages/Expenses/MyExpenses.js"
with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

# The unique lines to target from the view_file output:
start_marker = '<tbody className="divide-y divide-[#F1F5F9]">\n                                                    {isRenewal ? (\n'
end_marker = "                                                    ) : (\n                                                        (expense.dailyExpenses || [])"

start_idx = content.find(start_marker)
if start_idx == -1:
    print("Start marker not found")
    sys.exit(1)

# Advance start_idx past the `isRenewal ? (` line
start_inner = start_idx + len(start_marker)

end_idx = content.find(end_marker, start_inner)
if end_idx == -1:
    print("End marker not found")
    sys.exit(1)

# The new content to insert
new_content = """                                                        expense.category === 'Mobile Recharge' ? (
                                                            <tr className="h-[56px] bg-white border-b border-[#F1F5F9]">
                                                                <td className="px-6 py-3">
                                                                    <div className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider mb-0.5 opacity-80">{safeFormat(expense.date, 'EEE')}</div>
                                                                    <div className="text-[13px] font-bold text-card-text">{safeFormat(expense.date, 'dd-MM-yyyy')}</div>
                                                                </td>
                                                                <td className="px-6 py-3">
                                                                    <div className="text-[14px] font-black text-[#1d4ed8] uppercase tracking-tight leading-tight">{renewalMeta?.mobile_number || 'N/A'}</div>
                                                                    {renewalMeta?.sim_name && <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{renewalMeta.sim_name}</div>}
                                                                </td>
                                                                <td className="px-6 text-[13px] font-bold text-[#475569]">{renewalMeta?.validity_days ? `${renewalMeta.validity_days} Days` : '\u2014'}</td>
                                                                <td className="px-6 text-right text-[14px] font-semibold text-[#475569]">\u20b9{Number(renewalMeta?.plan_amount || 0).toLocaleString('en-IN')}</td>
                                                                <td className="px-6 text-right text-[14px] font-semibold text-[#475569]">{renewalMeta?.platform_fee ? `\u20b9${Number(renewalMeta.platform_fee).toLocaleString('en-IN')}` : '\u2014'}</td>
                                                                <td className="px-6 text-[13px] font-bold text-card-text">{safeFormat(renewalMeta?.expire_date, 'dd-MM-yyyy')}</td>
                                                                <td className="px-6 text-right text-[15px] font-black text-[#0085db]">\u20b9{Number(expense.totalAmount || 0).toLocaleString('en-IN')}</td>
                                                            </tr>
                                                        ) : (
                                                            <tr className="h-[56px] bg-white border-b border-[#F1F5F9]">
                                                                <td className="px-6 py-3">
                                                                    <div className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider mb-0.5 opacity-80">{safeFormat(expense.date, 'EEE')}</div>
                                                                    <div className="text-[13px] font-bold text-card-text">{safeFormat(expense.date, 'dd-MM-yyyy')}</div>
                                                                </td>
                                                                <td className="px-6 text-[13px] font-bold text-card-text">{renewalMeta?.assigned_to_name || renewalMeta?.incharge_to || 'N/A'}</td>
                                                                <td className="px-6 py-3">
                                                                    <div className="text-[14px] font-black text-[#1d4ed8] uppercase tracking-tight leading-tight">{renewalMeta?.internet_provider || 'N/A'}</div>
                                                                    {renewalMeta?.location && <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{renewalMeta.location}</div>}
                                                                </td>
                                                                <td className="px-6 text-[13px] font-bold text-[#475569]">{renewalMeta?.validity_days ? `${renewalMeta.validity_days} Days` : (renewalMeta?.plan_type || '\u2014')}</td>
                                                                <td className="px-6 text-right text-[14px] font-semibold text-[#475569]">\u20b9{Number(renewalMeta?.plan_amount || 0).toLocaleString('en-IN')}</td>
                                                                <td className="px-6 text-[13px] font-bold text-card-text">{safeFormat(renewalMeta?.expire_date || renewalMeta?.next_due_date, 'dd-MM-yyyy')}</td>
                                                                <td className="px-6 text-center">
                                                                    <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border ${getStatusColor(expense.status)}`}>
                                                                        {getStatusLabel(expense.status)}
                                                                    </span>
                                                                </td>
                                                                <td className="px-6 text-right text-[15px] font-black text-[#0085db]">\u20b9{Number(expense.totalAmount || 0).toLocaleString('en-IN')}</td>
                                                            </tr>
                                                        )\n"""

updated_content = content[:start_inner] + new_content + content[end_idx:]

with open(file_path, "w", encoding="utf-8") as f:
    f.write(updated_content)

print("Successfully updated MyExpenses.js")
