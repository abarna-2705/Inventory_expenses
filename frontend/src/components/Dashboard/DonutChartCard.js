import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { FiMoreHorizontal } from 'react-icons/fi';

const DonutChartCard = ({ title, data }) => {
  const COLORS = ['#3d5af1', '#FA896B', '#13DEB9', '#FFD43B'];

  return (
    <div className="bg-white rounded-card shadow-card p-6 transition-all hover:shadow-card-hover flex flex-col h-full">
      <div className="flex justify-between items-center mb-6">
        <h3 className="font-bold text-card-text text-[15px]">{title}</h3>
        <button className="text-muted"><FiMoreHorizontal size={20} /></button>
      </div>

      <div className="flex flex-col lg:flex-row flex-1 items-center gap-6">
        <div className="flex-1 min-h-[200px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={80}
                paddingAngle={5}
                dataKey="value"
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="flex-1 w-full space-y-4">
          {data.map((item, index) => (
            <div key={index} className="flex justify-between items-center group">
              <div className="flex items-center gap-3">
                <div 
                  className="w-3 h-3 rounded-full" 
                  style={{ backgroundColor: COLORS[index % COLORS.length] }} 
                />
                <span className="text-muted text-[12px] font-bold uppercase tracking-wider">{item.name}</span>
              </div>
              <div className="text-right">
                <span className="text-[14px] font-bold text-card-text block group-hover:text-brand transition-colors">
                  {item.value.toLocaleString()}
                </span>
                {item.trend && (
                  <span className="text-[10px] text-[#00c853] font-bold">+{item.trend}%</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default DonutChartCard;
