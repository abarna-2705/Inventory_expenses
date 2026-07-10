import React from 'react';
import { FiMoreHorizontal } from 'react-icons/fi';

const DataTableCard = ({ title, columns, data }) => {
  const getStatusBadge = (status) => {
    switch (status?.toLowerCase()) {
      case 'paid':
      case 'in stock':
      case 'available':
        return 'border border-[#c8e6c9] text-[#2e7d32] bg-[#e8f5e9]';
      case 'pending':
      case 'ordered':
      case 'on holiday':
        return 'border border-[#ffe082] text-[#ffb300] bg-[#fff8e1]';
      case 'low stock':
      case 'on leave':
        return 'border border-[#ffcc80] text-[#f57c00] bg-[#fff3e0]';
      case 'out of stock':
      case 'overdue':
      case 'absent':
        return 'border border-[#ffcdd2] text-[#ff1744] bg-[#fff0f0]';
      default:
        return 'border border-eef0f8 text-muted bg-page';
    }
  };

  return (
    <div className="bg-white rounded-card shadow-card p-6 h-full flex flex-col transition-all hover:shadow-card-hover">
      <div className="flex justify-between items-center mb-6">
        <h3 className="font-bold text-card-text text-[15px]">{title}</h3>
        <button className="text-muted"><FiMoreHorizontal size={20} /></button>
      </div>

      <div className="overflow-x-auto -mx-6">
        <table className="w-full text-left border-collapse min-w-[600px]">
          <thead>
            <tr className="bg-page">
              {columns.map((col, i) => (
                <th key={i} className="px-6 py-3 text-[10px] font-bold text-muted uppercase tracking-wider">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, i) => (
              <tr key={i} className="group hover:bg-page/40 transition-colors border-b border-eef0f8 last:border-0 font-sans">
                {columns.map((col, j) => {
                  const val = row[col.key];
                  if (col.key === 'profile' || col.key === 'product') {
                    return (
                      <td key={j} className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <img 
                            src={val.image || `https://ui-avatars.com/api/?name=${val.name}&background=3d5af1&color=fff`} 
                            className="w-10 h-10 rounded-full border-2 border-white shadow-sm" 
                            alt={val.name} 
                          />
                          <div>
                            <p className="text-[13px] font-bold text-card-text group-hover:text-brand transition-colors">{val.name}</p>
                            <span className="text-muted text-[11px] font-medium">{val.subtitle}</span>
                          </div>
                        </div>
                      </td>
                    );
                  }
                  if (col.key === 'status') {
                    return (
                      <td key={j} className="px-6 py-4">
                        <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${getStatusBadge(val)}`}>
                          {val}
                        </span>
                      </td>
                    );
                  }
                  return (
                    <td key={j} className="px-6 py-4 text-[13px] font-bold text-card-text group-hover:text-brand transition-colors">
                      {val}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DataTableCard;
