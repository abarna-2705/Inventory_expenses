import React from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts';
import { FiMoreHorizontal } from 'react-icons/fi';

const MainBarChartCard = ({ title, data, summaryItems, buttonText, onButtonClick }) => {
  return (
    <div className="bg-white rounded-card shadow-card p-6 transition-all hover:shadow-card-hover flex flex-col h-full">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h3 className="font-bold text-card-text text-[15px] mb-1">{title}</h3>
          <p className="text-muted text-[12px]">Volume vs Cost comparison</p>
        </div>
        <button className="text-muted"><FiMoreHorizontal size={20} /></button>
      </div>

      <div className="flex flex-col md:flex-row flex-1 gap-8">
        {/* Chart Section */}
        <div className="flex-[1.8] min-h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef0f8" />
              <XAxis 
                dataKey="name" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#8c9ab0', fontSize: 11, fontWeight: 500 }}
                dy={10}
              />
              <YAxis 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#8c9ab0', fontSize: 11, fontWeight: 500 }}
              />
              <Tooltip 
                cursor={{ fill: 'rgba(232,236,255,0.4)', radius: [6,6,0,0] }}
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
              />
              <Bar dataKey="val1" fill="#3d5af1" radius={[4, 4, 0, 0]} barSize={12} />
              <Bar dataKey="val2" fill="#4fc3f7" radius={[4, 4, 0, 0]} barSize={12} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Summary Section */}
        <div className="flex-1 flex flex-col justify-between py-1">
          <div className="space-y-6">
            {summaryItems.map((item, index) => (
              <div key={index} className="flex items-center justify-between group">
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                  <div>
                    <span className="text-muted text-[11px] font-bold uppercase tracking-wider block">
                      {item.label}
                    </span>
                    <span className="text-[15px] font-bold text-card-text block -mt-1 group-hover:text-brand transition-colors">
                      {item.value}
                    </span>
                  </div>
                </div>
                <item.icon size={20} style={{ color: item.color, opacity: 0.8 }} />
              </div>
            ))}
          </div>

          <button
            onClick={onButtonClick}
            className="mt-8 bg-brand text-white px-6 py-2.5 rounded-xl text-sm font-bold hover:bg-brand-light shadow-md transition-all w-full cursor-pointer"
          >
            {buttonText || "View Full Report"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default MainBarChartCard;
