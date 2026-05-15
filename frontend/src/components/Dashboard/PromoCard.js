import React from 'react';
import promoImg from '../../assets/images/dashboard_promo_gift.png';

const PromoCard = ({ title, subtitle, avatars }) => {
  return (
    <div className="bg-[#FFF0EC] rounded-card shadow-card h-full flex flex-col overflow-hidden group">
      <div className="flex-1 flex items-center justify-center p-6 relative">
         <div className="absolute inset-0 bg-white/40 scale-0 group-hover:scale-100 transition-transform duration-500 rounded-full blur-2xl" />
         <img 
            src={promoImg} 
            alt="Promo" 
            className="max-h-[120px] w-auto relative z-10 transform group-hover:translate-y-[-5px] transition-transform duration-300" 
         />
      </div>
      
      <div className="bg-white p-6 rounded-t-[32px] mt-[-16px] relative z-20">
        <h4 className="text-[16px] font-bold text-card-text mb-1 leading-tight">{title}</h4>
        <p className="text-muted text-[12px] font-medium mb-4">{subtitle}</p>
        
        <div className="flex items-center -space-x-3">
          {avatars?.map((src, i) => (
            <img 
              key={i} 
              src={src} 
              className="w-8 h-8 rounded-full border-2 border-white object-cover" 
              alt={`avatar-${i}`} 
            />
          ))}
          {avatars?.length > 4 && (
            <div className="w-8 h-8 rounded-full border-2 border-white bg-page flex items-center justify-center text-[10px] font-bold text-muted">
              +{avatars.length - 4}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PromoCard;
