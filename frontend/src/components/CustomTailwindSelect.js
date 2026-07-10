import React, { useState, useEffect, useRef } from 'react';

const CustomTailwindSelect = ({ value, label, placeholder, options, onChange, fullWidth = true, maxHeight = 300 }) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const selectedOption = options.find(o => o.value === value);
    const displayText = selectedOption ? selectedOption.label : (label || placeholder || 'Select Option');

    return (
        <div className={`relative ${fullWidth ? 'w-full' : ''}`} ref={dropdownRef}>
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between px-4 py-3 border border-gray-200 hover:border-[#0085db] rounded-[12px] bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#0085db]/20 h-[56px] shadow-sm text-sm transition-all duration-200"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
                <span className="truncate font-semibold text-[#2A3547]">{displayText}</span>
                <svg className={`w-5 h-5 text-gray-400 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
            </button>
            {isOpen && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-100 rounded-[12px] flex flex-col shadow-[0_10px_40px_-10px_rgba(0,0,0,0.2)] z-[1000] overflow-hidden min-w-[220px] transform origin-top transition-all duration-200">
                    <div className="overflow-y-auto py-1.5" style={{ maxHeight: `${maxHeight}px` }}>
                        {options.map((opt) => (
                            <button
                                key={opt.value}
                                type="button"
                                className={`w-full text-left px-5 py-3 text-sm transition-all duration-150 hover:bg-[#0085db] hover:text-white ${value === opt.value ? 'bg-[#ECF2FF] text-[#0085db] font-bold' : 'text-[#5A6A85] font-semibold hover:font-bold'}`}
                                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                                onClick={() => {
                                    onChange({ target: { value: opt.value } });
                                    setIsOpen(false);
                                }}
                            >
                                {opt.label}
                            </button>
                        ))}
                        {options.length === 0 && (
                            <div className="px-4 py-2 text-sm text-gray-500 italic">No options available</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default CustomTailwindSelect;
