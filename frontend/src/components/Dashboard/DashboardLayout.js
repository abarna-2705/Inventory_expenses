import React from 'react';

const DashboardLayout = ({ children }) => {
  return (
    <div className="bg-page min-h-screen p-4 md:p-6" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <div className="max-w-[1600px] mx-auto space-y-6">
        {/* ROW 1: Hero + KPIs */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-5 mb-5">
          <div className="w-full">
            {children[0]} {/* WelcomeHeroCard */}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-1 gap-5">
             <div className="hidden lg:block space-y-5">
                {children[1]}
                {children[2]}
             </div>
             <div className="lg:hidden grid grid-cols-1 md:grid-cols-3 gap-5">
                {children[1]}
                {children[2]}
                {children[3]}
             </div>
             <div className="hidden lg:block">
                {children[3]}
             </div>
          </div>
        </div>

        {/* ROW 2: Main Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-5 mb-5">
          <div className="w-full">
            {children[4]} {/* MainBarChartCard */}
          </div>
          <div className="w-full">
            {children[5]} {/* LineChartCard */}
          </div>
        </div>

        {/* ROW 3: Stack + Donut + Promo */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
          <div className="w-full">
            {children[6]} {/* GoalProfileStack */}
          </div>
          <div className="w-full">
            {children[7]} {/* DonutChartCard */}
          </div>
          <div className="w-full">
            {children[8]} {/* PromoCard */}
          </div>
        </div>

        {/* ROW 4: Timeline + Table */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.6fr] gap-5">
          <div className="w-full">
            {children[9]} {/* TimelineCard */}
          </div>
          <div className="w-full">
            {children[10]} {/* DataTableCard */}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardLayout;
