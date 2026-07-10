import React, { useState } from 'react';
import { FiMoreHorizontal, FiClock } from 'react-icons/fi';

const TimelineCard = ({ title, tabs, events }) => {
  const [activeTab, setActiveTab] = useState(0);

  return (
    <div className="bg-white rounded-card shadow-card p-6 transition-all hover:shadow-card-hover flex flex-col h-full">
      <div className="flex justify-between items-center mb-6">
        <h3 className="font-bold text-card-text text-[15px]">{title}</h3>
        <button className="text-muted"><FiMoreHorizontal size={20} /></button>
      </div>

      <div className="flex gap-2 mb-6 overflow-x-auto pb-2 scrollbar-hide">
        {tabs.map((tab, i) => (
          <button
            key={i}
            onClick={() => setActiveTab(i)}
            className={`px-4 py-1.5 rounded-full text-[12px] font-bold transition-all whitespace-nowrap ${
              activeTab === i 
                ? 'bg-brand text-white shadow-md' 
                : 'bg-page text-muted hover:bg-eef0f8'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="space-y-5 flex-1 overflow-y-auto pr-1">
        {events.map((event, i) => (
          <div key={i} className="flex gap-4 group">
            <span className="text-muted text-[11px] font-bold w-10 pt-1 leading-none">{event.time}</span>
            <div 
              className="flex-1 p-4 rounded-xl bg-page/50 border-l-[4px] relative transition-all group-hover:bg-page"
              style={{ borderLeftColor: event.color || '#3d5af1' }}
            >
              <h4 className="text-[14px] font-bold text-card-text mb-1">{event.title}</h4>
              <div className="flex items-center gap-1.5 mb-3 text-muted text-[11px] font-medium">
                <FiClock size={12} />
                <span>{event.duration}</span>
              </div>
              <div className="flex -space-x-2">
                {event.avatars?.map((src, j) => (
                  <img 
                    key={j} 
                    src={src} 
                    className="w-6 h-6 rounded-full border-2 border-white object-cover" 
                    alt="avatar" 
                  />
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default TimelineCard;
