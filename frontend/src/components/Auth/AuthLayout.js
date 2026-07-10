import React from 'react';
import logo from '../../assets/images/Ninja_media_logo.png';
import authIllustrationDefault from '../../assets/images/spike_auth_illustration.png';

const AuthLayout = ({ children, title, subtitle, illustration, hideIllustration = false }) => {
  return (
    <div className="relative grid place-items-center min-h-[100dvh] w-full p-4 md:p-8">
      {/* Fixed Background Layer */}
      <div className="fixed inset-0 overflow-hidden -z-10" style={{
        background: 'linear-gradient(135deg, #e8f0fe 0%, #f0f4ff 40%, #e6f7ff 70%, #fce8ff 100%)'
      }}>
        {/* Animated blobs */}
        <div className="absolute top-[-8%] right-[-4%] w-[420px] h-[420px] rounded-full opacity-60"
          style={{
            background: 'radial-gradient(circle, #60a5fa 0%, #3b82f6 50%, transparent 75%)',
            filter: 'blur(60px)',
            animation: 'floatBlob1 8s ease-in-out infinite alternate'
          }} />
        <div className="absolute bottom-[-10%] left-[-4%] w-[500px] h-[500px] rounded-full opacity-50"
          style={{
            background: 'radial-gradient(circle, #a78bfa 0%, #7c3aed 50%, transparent 75%)',
            filter: 'blur(70px)',
            animation: 'floatBlob2 10s ease-in-out infinite alternate'
          }} />
        <div className="absolute top-[40%] left-[30%] w-[300px] h-[300px] rounded-full opacity-30"
          style={{
            background: 'radial-gradient(circle, #34d399 0%, #059669 50%, transparent 75%)',
            filter: 'blur(80px)',
            animation: 'floatBlob3 12s ease-in-out infinite alternate'
          }} />
        {/* Subtle grid pattern */}
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'40\' height=\'40\' viewBox=\'0 0 40 40\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'%230085db\' fill-opacity=\'1\'%3E%3Cpath d=\'M0 0h1v40H0zm40 0h-1v40h1zM0 0v1h40V0zM0 40v-1h40v1z\'/%3E%3C/g%3E%3C/svg%3E")' }} />
      </div>

      <style>{`
        @keyframes floatBlob1 {
          from { transform: translate(0, 0) scale(1); }
          to { transform: translate(-30px, 30px) scale(1.08); }
        }
        @keyframes floatBlob2 {
          from { transform: translate(0, 0) scale(1); }
          to { transform: translate(25px, -25px) scale(1.05); }
        }
        @keyframes floatBlob3 {
          from { transform: translate(0, 0) scale(0.95); }
          to { transform: translate(-20px, 20px) scale(1.1); }
        }
      `}</style>

      {/* Main Card */}
      <div className={`flex flex-col md:flex-row w-full ${hideIllustration ? 'max-w-[700px]' : 'max-w-[1200px]'} md:min-h-[597px] rounded-[28px] overflow-hidden relative z-10 mx-auto`}
        style={{
          boxShadow: '0 32px 80px rgba(0, 133, 219, 0.15), 0 8px 24px rgba(0,0,0,0.08)',
          backdropFilter: 'blur(2px)'
        }}>

          {/* Left Side - Illustration with gradient background */}
          {!hideIllustration && (
            <div className="hidden md:flex flex-col w-1/2 p-8 lg:p-12 relative overflow-hidden"
              style={{
                background: 'linear-gradient(145deg, #0056b3 0%, #0085db 45%, #00a3ff 100%)'
              }}>
              {/* Decorative circles */}
              <div className="absolute top-[-60px] right-[-60px] w-[220px] h-[220px] rounded-full opacity-10"
                style={{ background: 'white' }} />
              <div className="absolute bottom-[-80px] left-[-40px] w-[250px] h-[250px] rounded-full opacity-10"
                style={{ background: 'white' }} />
              <div className="absolute top-[40%] right-[-30px] w-[120px] h-[120px] rounded-full opacity-10"
                style={{ background: 'white' }} />
              {/* Dot pattern */}
              <div className="absolute inset-0 opacity-[0.07]"
                style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '24px 24px' }} />

              <div className="flex items-center gap-4 mb-8 relative z-10">
                <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center border border-white/30">
                  <img src={logo} alt="NinjaMedia" className="h-8 w-auto" />
                </div>
                <div>
                  <span className="text-xl font-extrabold text-white tracking-tight">Ninja Media</span>
                  <p className="text-white/60 text-xs font-medium mt-0.5">Inventory System</p>
                </div>
              </div>

              <div className="flex-1 flex items-center justify-center relative z-10">
                <img
                  src={illustration || authIllustrationDefault}
                  alt="Auth Illustration"
                  className="max-w-full h-auto max-h-[460px] object-contain drop-shadow-2xl"
                />
              </div>

              <div className="relative z-10 mt-4">
                <p className="text-white/50 text-xs font-medium text-center">
                  Secure · Reliable · Efficient
                </p>
              </div>
            </div>
          )}

          {/* Right Side - Form */}
          <div className={`flex flex-col justify-center w-full ${hideIllustration ? '' : 'md:w-1/2'} p-6 sm:p-10 md:p-14 lg:p-16 bg-white`}>
            {/* Mobile logo */}
            <div className="flex md:hidden items-center gap-3 mb-8">
              <img src={logo} alt="NinjaMedia" className="h-9 w-auto" />
              <span className="text-lg font-extrabold text-[#1B2559]">Ninja Media</span>
            </div>

            <div className="max-w-[450px] w-full mx-auto">
              <div className="mb-8">
                <div className="w-12 h-1 rounded-full mb-4" style={{ background: 'linear-gradient(90deg, #0085db, #00a3ff)' }} />
                <h1 className="text-[2rem] leading-tight font-extrabold text-[#1B2559] mb-2">
                  {title}
                </h1>
                <p className="text-[#667085] font-medium text-base">
                  {subtitle || "Your Admin Dashboard"}
                </p>
              </div>

              {children}
            </div>
          </div>
      </div>

    </div>
  );
};

export default AuthLayout;
