import React from 'react';
import { useSelector } from 'react-redux';

const WelcomeHeroCard = ({ username, onActionClick, todaySpend, performance }) => {
  const { user } = useSelector((state) => state.auth);
  
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  const formatCurrency = (val) => 
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(val || 0);

  return (
    <div className="bg-white rounded-card shadow-card p-6 md:p-8 flex flex-col md:flex-row items-center justify-between relative overflow-hidden transition-all duration-200 hover:shadow-card-hover group">
      <div className="relative z-10 w-full md:w-3/5 text-center md:text-left">
        <div className="flex items-center gap-3 mb-4 justify-center md:justify-start">
           <div className="w-10 h-10 rounded-full bg-brand-pale flex items-center justify-center">
              <img 
                src={`https://ui-avatars.com/api/?name=${username || 'User'}&background=3d5af1&color=fff`} 
                className="w-8 h-8 rounded-full" 
                alt="avatar" 
              />
           </div>
           <h2 className="text-card-text text-xl md:text-[22px] font-bold">
              {getGreeting()}, {username || 'User'}!
           </h2>
        </div>
        <div className="flex gap-8 mb-6 justify-center md:justify-start">
           <div>
              <p className="text-[26px] font-bold text-card-text">{formatCurrency(todaySpend)} <span className="text-sm text-[#00c853] font-bold">↑</span></p>
              <p className="text-muted text-xs font-medium">Today's Spend</p>
           </div>
           <div className="border-l border-eef0f8 h-10 self-center"></div>
           <div>
              <p className="text-[26px] font-bold text-card-text">{performance}% <span className="text-sm text-[#00c853] font-bold">↑</span></p>
              <p className="text-muted text-xs font-medium">Overall Performance</p>
           </div>
        </div>
        {/* <button 
          onClick={onActionClick} 
          className="bg-brand text-white px-6 py-2.5 rounded-xl text-sm font-bold hover:bg-brand-light shadow-md transition-all w-max cursor-pointer"
        >
          View Full Analytics
        </button> */}
      </div>
      
      <div className="hidden md:block absolute right-0 bottom-0 z-0 w-[45%] h-full pointer-events-none">
         <div className="relative w-full h-full transform transition-all duration-500 group-hover:scale-105">
          <img 
            src="/assets/welcome-illustration.png" 
            alt="Welcome Illustration" 
            className="w-full h-full object-contain object-right-bottom"
          />
         </div>
      </div>
    </div>
  );
};

export default WelcomeHeroCard;
