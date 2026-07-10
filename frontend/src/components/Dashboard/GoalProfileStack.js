import React from 'react';

const GoalProfileStack = ({ goalTitle, goalValue, userName, userRole, userRoleHighlight, userAvatar }) => {
  return (
    <div className="flex flex-col gap-5 h-full">
      {/* Top Card - Goals */}
      <div className="flex-1 bg-white rounded-card shadow-card p-6 relative overflow-hidden transition-all hover:shadow-card-hover flex flex-col justify-center">
        <div className="absolute top-0 right-0 w-24 h-full bg-gradient-to-l from-brand-pale/30 to-transparent pointer-events-none" />
        <p className="text-muted text-[11px] font-bold uppercase tracking-wider mb-2">{goalTitle}</p>
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-[24px] font-bold text-card-text">{goalValue}%</h4>
        </div>
        <div className="w-full h-1.5 bg-eef0f8 rounded-full overflow-hidden">
          <div 
            className="h-full bg-brand rounded-full transition-all duration-700"
            style={{ width: `${goalValue}%` }}
          />
        </div>
      </div>

      {/* Bottom Card - Profile */}
      <div className="flex-1 bg-white rounded-card shadow-card p-6 transition-all hover:shadow-card-hover flex flex-col justify-between">
        <div className="flex justify-between items-start">
          <img 
            src={userAvatar} 
            alt={userName} 
            className="w-12 h-12 rounded-full ring-2 ring-brand-pale object-cover" 
          />
          {userRoleHighlight && (
            <span className="text-[10px] uppercase tracking-wider font-bold text-[#FA896B] bg-[#fff0f0] px-2 py-0.5 rounded-md">
              {userRoleHighlight}
            </span>
          )}
        </div>
        <div className="mt-4">
          <h5 className="text-[15px] font-bold text-card-text leading-tight">{userName}</h5>
          <p className="text-muted text-[12px] font-medium">{userRole}</p>
        </div>
      </div>
    </div>
  );
};

export default GoalProfileStack;
