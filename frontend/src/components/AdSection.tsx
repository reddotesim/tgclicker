import { useState, useEffect } from 'react';
import { Play, Tv, Sparkles, Zap, Loader2 } from 'lucide-react';
import type { User } from '../../../backend/src/shared/types';

interface AdSectionProps {
  user: User;
  onAdCompleted: (updatedUser: User) => void;
  initData: string;
  triggerHaptic: (style?: any) => void;
  triggerNotificationFeedback: (type: any) => void;
  isBoosterActive: boolean;
  boosterTimeLeft: string;
}

export function AdSection({
  onAdCompleted,
  initData,
  triggerHaptic,
  triggerNotificationFeedback,
  isBoosterActive,
  boosterTimeLeft,
}: AdSectionProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [countdown, setCountdown] = useState(5); // 5 second mock video
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let timer: any;
    if (isPlaying) {
      timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            handleAdComplete();
            return 0;
          }
          const nextVal = prev - 1;
          setProgress(((5 - nextVal) / 5) * 100);
          return nextVal;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isPlaying]);

  const startAd = () => {
    triggerHaptic('medium');
    setIsPlaying(true);
    setProgress(0);
    setCountdown(5);
  };

  const handleAdComplete = async () => {
    setLoading(true);
    setIsPlaying(false);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/ads/complete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': initData,
        },
        body: JSON.stringify({ type: 'rewarded_booster' }),
      });

      if (!response.ok) {
        throw new Error('Failed to record ad view');
      }

      const updatedUser = await response.json();
      triggerNotificationFeedback('success');
      onAdCompleted(updatedUser);
    } catch (error) {
      console.error('Error recording ad completion:', error);
      triggerNotificationFeedback('error');
      alert('Failed to complete ad verification. Please try again.');
    } finally {
      setLoading(false);
      setProgress(0);
    }
  };

  return (
    <div className="glass-panel rounded-3xl p-6 mt-4 relative overflow-hidden">
      {/* Background Glow */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl -mr-10 -mt-10" />

      {isPlaying ? (
        <div className="flex flex-col items-center justify-center py-6">
          <div className="relative w-24 h-24 flex items-center justify-center">
            {/* Spinning Video Circle */}
            <svg className="w-full h-full transform -rotate-90">
              <circle
                cx="48"
                cy="48"
                r="40"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="6"
                fill="transparent"
              />
              <circle
                cx="48"
                cy="48"
                r="40"
                stroke="#f59e0b"
                strokeWidth="6"
                fill="transparent"
                strokeDasharray={2 * Math.PI * 40}
                strokeDashoffset={2 * Math.PI * 40 * (1 - progress / 100)}
                className="transition-all duration-1000 ease-linear"
              />
            </svg>
            <div className="absolute text-3xl font-extrabold text-amber-500">
              {countdown}s
            </div>
          </div>
          <p className="text-slate-400 mt-4 text-sm animate-pulse">
            Watching Sponsored Stream... Do not close.
          </p>
        </div>
      ) : (
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="bg-amber-500/20 p-3 rounded-2xl border border-amber-500/30 text-amber-500">
              <Tv size={28} />
            </div>
            <div>
              <h3 className="font-bold text-lg flex items-center space-x-1">
                <span>Rewarded Video Boost</span>
                <Sparkles size={16} className="text-amber-400 animate-pulse" />
              </h3>
              <p className="text-slate-400 text-xs mt-0.5">
                Watch a short ad to earn a <span className="text-amber-400 font-bold">5x click multiplier</span> for 10 min!
              </p>
            </div>
          </div>

          <button
            onClick={startAd}
            disabled={loading || isBoosterActive}
            className={`px-5 py-3 rounded-2xl flex items-center space-x-2 font-bold text-sm glow-btn ${
              isBoosterActive
                ? 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 cursor-default shadow-none'
                : 'bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-600 hover:to-yellow-500 text-slate-950'
            }`}
          >
            {loading ? (
              <Loader2 className="animate-spin" size={18} />
            ) : isBoosterActive ? (
              <>
                <Zap size={16} className="fill-current animate-bounce" />
                <span>Active ({boosterTimeLeft})</span>
              </>
            ) : (
              <>
                <Play size={14} className="fill-current" />
                <span>Watch</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
export default AdSection;
