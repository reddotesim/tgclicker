import { useState } from 'react';
import { Zap } from 'lucide-react';
import type { User } from '../../../backend/src/shared/types';
import TonIcon from './TonIcon';

interface ClickerProps {
  user: User;
  localBalance: number;
  setLocalBalance: React.Dispatch<React.SetStateAction<number>>;
  unSyncedClicks: number;
  setUnSyncedClicks: React.Dispatch<React.SetStateAction<number>>;
  triggerHaptic: (style?: any) => void;
  isBoosterActive: boolean;
}

interface FloatNumber {
  id: number;
  x: number;
  y: number;
  value: number;
}

export function Clicker({
  user,
  localBalance,
  setLocalBalance,
  unSyncedClicks,
  setUnSyncedClicks,
  triggerHaptic,
  isBoosterActive,
}: ClickerProps) {
  const [floats, setFloats] = useState<FloatNumber[]>([]);
  const [isPressed, setIsPressed] = useState(false);

  const handleClick = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    e.preventDefault();
    triggerHaptic('light');

    // Calculate click coordinates relative to the click target
    const rect = e.currentTarget.getBoundingClientRect();
    let clientX = 0;
    let clientY = 0;

    if ('touches' in e) {
      if (e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
      } else {
        return;
      }
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const x = clientX - rect.left;
    const y = clientY - rect.top;

    // Calculate click value
    const referralBonus = user.referralBonus || 0;
    const baseClickValue = user.clickPower + referralBonus;
    const multiplier = isBoosterActive ? 5 : 1;
    const clickValue = baseClickValue * multiplier;

    // 1. Instant local balance updates (no latency)
    setLocalBalance((prev) => prev + clickValue);

    // 2. Queue for server sync
    setUnSyncedClicks((prev) => prev + 1);

    // 3. Spawn floating number
    const newFloat: FloatNumber = {
      id: Date.now() + Math.random(),
      x,
      y,
      value: clickValue,
    };

    setFloats((prev) => [...prev, newFloat]);
    setIsPressed(true);
    setTimeout(() => setIsPressed(false), 80);

    // Clean up float from DOM after animation completes
    setTimeout(() => {
      setFloats((prev) => prev.filter((f) => f.id !== newFloat.id));
    }, 750);
  };

  return (
    <div className="flex flex-col items-center justify-center space-y-6 pt-4">
      {/* Coin Balance Display */}
      <div className="flex flex-col items-center space-y-1">
        <span className="text-slate-500 font-extrabold text-[10px] tracking-widest uppercase">
          Total Balance
        </span>
        <div className="flex items-center space-x-2">
          <div className="p-0.5 rounded-full bg-slate-900 border border-white/10 shadow-inner">
            <TonIcon className="w-9 h-9" />
          </div>
          <span className="text-4xl font-black tracking-tight text-glow">
            {localBalance.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
          </span>
        </div>
        <div className="text-[11px] text-slate-400 flex items-center space-x-1">
          <Zap size={10} className="text-cyan-400 fill-cyan-400/30" />
          <span>Tap Value: {parseFloat(((user.clickPower + (user.referralBonus || 0)) * (isBoosterActive ? 5 : 1)).toFixed(2))}</span>
        </div>
      </div>

      {/* Tapping Circular Zone */}
      <div className="relative py-6">
        <div
          onTouchStart={handleClick}
          onMouseDown={handleClick}
          className={`relative w-64 h-64 rounded-full flex items-center justify-center cursor-pointer transition-transform duration-75 select-none bg-slate-900 border-4 border-slate-800 ${
            isPressed ? 'scale-[0.96]' : 'hover:scale-[1.01]'
          }`}
          style={{
            boxShadow: isBoosterActive
              ? '0 0 35px rgba(245, 158, 11, 0.4), inset 0 0 20px rgba(245, 158, 11, 0.2)'
              : '0 0 30px rgba(56, 189, 248, 0.25), inset 0 0 15px rgba(56, 189, 248, 0.1)',
          }}
        >
          {/* Outer rotating status ring */}
          <div
            className={`absolute inset-[-6px] rounded-full border-2 border-dashed transition-colors duration-500 ${
              isBoosterActive
                ? 'border-amber-500/40 animate-[spin_12s_linear_infinite]'
                : 'border-cyan-500/20 animate-[spin_20s_linear_infinite]'
            }`}
          />

          {/* Interactive Core Design */}
          <div
            className={`w-52 h-52 rounded-full bg-gradient-to-tr flex flex-col items-center justify-center shadow-2xl relative ${
              isBoosterActive
                ? 'from-amber-600 to-yellow-400'
                : 'from-slate-100 to-white border border-slate-200/40'
            }`}
          >
            {/* Gloss Overlay */}
            <div className="absolute inset-0 bg-white/20 rounded-full blur-[1px] opacity-40 mix-blend-overlay" />

            <TonIcon 
              className="w-24 h-24 filter drop-shadow-md" 
              withCircle={false} 
              fillColor={isBoosterActive ? '#FFFFFF' : '#24A1DE'} 
            />
            <span 
              className={`text-[9px] uppercase font-black tracking-widest mt-2 ${
                isBoosterActive ? 'text-amber-950/80' : 'text-sky-600/80'
              }`}
            >
              TAP ME!
            </span>
          </div>

          {/* Render Active Floating Numbers inside the tap zone */}
          {floats.map((f) => (
            <span
              key={f.id}
              className={`float-number ${
                isBoosterActive ? 'text-amber-400 text-glow-gold' : 'text-cyan-400 text-glow'
              }`}
              style={{
                left: f.x - 15,
                top: f.y - 15,
              }}
            >
              +{parseFloat(f.value.toFixed(2))}
            </span>
          ))}
        </div>
      </div>

      {/* Sync Warning if internet is slow */}
      {unSyncedClicks > 0 && (
        <div className="text-[10px] text-slate-500 flex items-center space-x-1 animate-pulse">
          <div className="w-1.5 h-1.5 bg-yellow-500 rounded-full" />
          <span>Syncing {unSyncedClicks} clicks with backend...</span>
        </div>
      )}
    </div>
  );
}
export default Clicker;
