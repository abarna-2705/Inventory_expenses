import React from 'react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts';
import { FiMoreHorizontal, FiActivity } from 'react-icons/fi';

const LineChartCard = ({ title, data, statsValue, statsLabel, trend }) => {
  const isNegative = trend < 0;

  return (
    <div className="bg-white rounded-card shadow-card p-6 transition-all hover:shadow-card-hover flex flex-col h-full">
      <div className="flex justify-between items-center mb-6">
        <h3 className="font-bold text-card-text text-[15px]">{title}</h3>
        <button className="text-muted"><FiMoreHorizontal size={20} /></button>
      </div>

      <div className="flex-1 min-h-[200px] mb-4">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef0f8" />
            <XAxis dataKey="name" hide />
            <YAxis hide />
            <Tooltip 
              contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
            />
            <Line 
              type="monotone" 
              dataKey="value" 
              stroke="#3d5af1" 
              strokeWidth={3} 
              dot={false} 
              activeDot={{ r: 6, fill: '#3d5af1', stroke: '#fff', strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="pt-4 border-t border-eef0f8 flex items-center gap-4">
        <div className="w-10 h-10 rounded-full bg-brand-pale flex items-center justify-center text-brand">
          <FiActivity size={20} />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[20px] font-bold text-card-text">{statsValue}</span>
            {trend && (
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${isNegative ? 'bg-[#fff0f0] text-[#ff1744]' : 'bg-[#e8f5e9] text-[#00c853]'}`}>
                {isNegative ? '↓' : '↑'} {Math.abs(trend)}%
              </span>
            )}
          </div>
          <p className="text-muted text-[11px] font-bold uppercase tracking-wider">{statsLabel}</p>
        </div>
      </div>
    </div>
  );
};

export default LineChartCard;
