import React from 'react';

const KPIStatCard = ({ title, value, trend, icon: Icon, color, blobColor }) => {
  const isNegative = trend < 0;
  
  return (
    <div className={`bg-white rounded-card shadow-card p-6 hover:shadow-card-hover transition-all cursor-pointer border-l-[3px] flex items-center justify-between group`} style={{ borderColor: blobColor || '#3d5af1' }}>
      <div>
        <p className="text-muted text-xs font-bold uppercase tracking-wider mb-2">{title}</p>
        <h4 className="text-[30px] font-bold text-card-text leading-tight group-hover:text-brand transition-colors">{value}</h4>
        {trend && (
          <p className={`${isNegative ? 'text-[#ff1744]' : 'text-[#00c853]'} text-[11px] font-bold mt-1`}>
            {isNegative ? '↓' : '↑'} {Math.abs(trend)}% 
            <span className="text-muted font-medium ml-1">vs last month</span>
          </p>
        )}
      </div>
      <div 
        className="w-12 h-12 rounded-full flex items-center justify-center transition-transform group-hover:scale-110" 
        style={{ backgroundColor: `${blobColor}15` || '#e8ecff', color: blobColor || '#3d5af1' }}
      >
        <Icon size={22} />
      </div>
    </div>
  );
};

export default KPIStatCard;
