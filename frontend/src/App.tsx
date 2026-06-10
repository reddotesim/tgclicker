import { useState, useEffect, useRef } from 'react';
import { Coins, Trophy, ShoppingBag, Tv, AlertTriangle, X, Users } from 'lucide-react';
import { useTelegram } from './hooks/useTelegram';
import type { User } from '../../backend/src/shared/types';
import Clicker from './components/Clicker';
import UpgradeShop from './components/UpgradeShop';
import Leaderboard from './components/Leaderboard';
import AdSection from './components/AdSection';
import FriendsSection from './components/FriendsSection';
import TonIcon from './components/TonIcon';

type Tab = 'clicker' | 'upgrades' | 'leaderboard' | 'boosters' | 'friends';

export function App() {
  const { initData, user: tgUser, triggerHaptic, triggerNotificationFeedback, webApp } = useTelegram();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Gameplay State
  const [localBalance, setLocalBalance] = useState(0);
  const [unSyncedClicks, setUnSyncedClicks] = useState(0);
  const [lastSyncTime, setLastSyncTime] = useState(Date.now());
  const [activeTab, setActiveTab] = useState<Tab>('clicker');

  // Booster Timer State
  const [isBoosterActive, setIsBoosterActive] = useState(false);
  const [boosterTimeLeft, setBoosterTimeLeft] = useState('00:00');

  // Offline earnings modal
  const [showOfflineModal, setShowOfflineModal] = useState(false);
  const [offlineEarnings, setOfflineEarnings] = useState(0);

  // References to keep state updated inside intervals
  const unSyncedClicksRef = useRef(unSyncedClicks);
  unSyncedClicksRef.current = unSyncedClicks;
  const lastSyncTimeRef = useRef(lastSyncTime);
  lastSyncTimeRef.current = lastSyncTime;

  // 1. Fetch profile on startup
  useEffect(() => {
    async function fetchProfile() {
      try {
        const response = await fetch(`${import.meta.env.VITE_API_URL}/api/me`, {
          headers: {
            'Authorization': initData,
          },
        });
        if (!response.ok) throw new Error('Failed to load user profile');
        const data: User = await response.json();
        
        setUser(data);
        setLocalBalance(data.balance);
        setLastSyncTime(Date.now());

        // Check and trigger offline earnings modal
        const lastSync = new Date(data.lastSyncAt).getTime();
        const now = Date.now();
        const elapsedMs = now - lastSync;
        if (elapsedMs > 10000 && data.passiveIncomePerHour > 0) {
          const cappedMs = Math.min(elapsedMs, 3 * 60 * 60 * 1000); // 3 hr offline cap
          const hours = cappedMs / (1000 * 60 * 60);
          const earnings = Math.floor(data.passiveIncomePerHour * hours);
          if (earnings > 0) {
            setOfflineEarnings(earnings);
            setShowOfflineModal(true);
          }
        }
      } catch (error) {
        console.error('Error fetching profile:', error);
      } finally {
        setLoading(false);
      }
    }

    if (initData) {
      fetchProfile();
    }
  }, [initData]);

  // 2. Local passive income ticker (increments balance every second)
  useEffect(() => {
    const interval = setInterval(() => {
      if (!user || user.passiveIncomePerHour <= 0) return;
      // Increment local balance by passive income fraction (per second)
      const perSec = user.passiveIncomePerHour / 3600;
      setLocalBalance((prev) => prev + perSec);
    }, 1000);

    return () => clearInterval(interval);
  }, [user]);

  // 3. 5x Booster duration checker
  useEffect(() => {
    const interval = setInterval(() => {
      if (!user || !user.boosterExpiresAt) {
        setIsBoosterActive(false);
        return;
      }

      const expiry = new Date(user.boosterExpiresAt).getTime();
      const now = Date.now();
      const diff = expiry - now;

      if (diff <= 0) {
        setIsBoosterActive(false);
        setBoosterTimeLeft('00:00');
        // Notify booster ended
        setUser((prev) => (prev ? { ...prev, boosterExpiresAt: null } : null));
      } else {
        setIsBoosterActive(true);
        const minutes = Math.floor(diff / 60000);
        const seconds = Math.floor((diff % 60000) / 1000);
        setBoosterTimeLeft(
          `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
        );
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [user]);

  // 4. Periodic Background Click Synchronization
  useEffect(() => {
    const syncClicks = async () => {
      const clicksToSend = unSyncedClicksRef.current;
      if (clicksToSend === 0) return;

      const duration = Date.now() - lastSyncTimeRef.current;
      
      // Speculatively clear inputs before the API call to handle ongoing taps
      setUnSyncedClicks((prev) => Math.max(0, prev - clicksToSend));
      setLastSyncTime(Date.now());

      try {
        const response = await fetch(`${import.meta.env.VITE_API_URL}/api/clicks`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': initData,
          },
          body: JSON.stringify({ clicks: clicksToSend, durationMs: duration }),
        });

        if (!response.ok) {
          throw new Error('Sync request rejected by server');
        }

        const updatedUser: User = await response.json();
        setUser(updatedUser);

        // Adjust local balance based on authoritative server response plus any new taps
        setLocalBalance(() => {
          const baseClickValue = updatedUser.clickPower + (updatedUser.referralBonus || 0);
          const isBoosterActiveServer =
            updatedUser.boosterExpiresAt !== null &&
            new Date(updatedUser.boosterExpiresAt) > new Date();
          const multiplier = isBoosterActiveServer ? 5 : 1;
          
          // Current taps that happened while waiting for API response
          const pendingTaps = unSyncedClicksRef.current;
          return updatedUser.balance + pendingTaps * baseClickValue * multiplier;
        });
      } catch (error) {
        console.error('[Sync Error] Failed to submit clicks:', error);
        // Rollback speculative clear on failure
        setUnSyncedClicks((prev) => prev + clicksToSend);
      }
    };

    const interval = setInterval(() => {
      syncClicks();
    }, 3000); // sync every 3s

    return () => clearInterval(interval);
  }, [initData]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950 space-y-4">
        <div className="w-16 h-16 rounded-full border-4 border-t-cyan-400 border-r-transparent border-b-cyan-400 border-l-transparent animate-spin" />
        <h1 className="text-xl font-black tracking-widest text-glow">TG CLICKER</h1>
        <p className="text-slate-500 text-xs animate-pulse">Establishing secure connection...</p>
      </div>
    );
  }

  if (user && user.flaggedAsCheater) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950 px-6 text-center">
        <div className="bg-red-500/20 p-4 rounded-full border border-red-500/40 text-red-500 mb-4 animate-bounce">
          <AlertTriangle size={48} />
        </div>
        <h1 className="text-2xl font-black text-red-400">UNUSUAL ACTIVITY DETECTED</h1>
        <p className="text-slate-400 text-sm mt-3 max-w-sm">
          This account has been flagged for automated clicking or sync manipulation. Game sessions have been restricted.
        </p>
        <div className="text-[10px] text-slate-600 mt-6 font-mono bg-slate-900 px-3 py-1.5 rounded-lg">
          ID: {user.telegramId}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-between max-w-md mx-auto relative px-4 pt-4 pb-24">
      {/* Top Header Row */}
      <header className="flex justify-between items-center bg-slate-900/40 border border-white/5 rounded-2xl px-4 py-3 backdrop-blur-sm">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-cyan-500 to-blue-500 flex items-center justify-center font-bold text-xs uppercase shadow">
            {tgUser?.first_name ? tgUser.first_name[0] : 'C'}
          </div>
          <div>
            <div className="font-extrabold text-xs leading-none">
              {tgUser?.first_name || 'Clicker'}
            </div>
            <div className="text-[9px] text-slate-500 mt-0.5 leading-none">
              @{tgUser?.username || 'anonymous'}
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-3 text-right">
          <div>
            <div className="text-[9px] text-slate-500 uppercase font-black leading-none">
              Mining Speed
            </div>
            <div className="font-extrabold text-[11px] text-cyan-400 mt-0.5 leading-none flex items-center justify-end space-x-0.5">
              <span>+{user?.passiveIncomePerHour.toLocaleString()}/hr</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-grow flex flex-col justify-center mt-2">
        {activeTab === 'clicker' && (
          <Clicker
            user={user!}
            localBalance={localBalance}
            setLocalBalance={setLocalBalance}
            unSyncedClicks={unSyncedClicks}
            setUnSyncedClicks={setUnSyncedClicks}
            triggerHaptic={triggerHaptic}
            isBoosterActive={isBoosterActive}
          />
        )}

        {activeTab === 'upgrades' && (
          <UpgradeShop
            user={user!}
            onUpgradePurchased={(updated) => {
              setUser(updated);
              setLocalBalance(updated.balance);
            }}
            initData={initData}
            triggerHaptic={triggerHaptic}
            triggerNotificationFeedback={triggerNotificationFeedback}
          />
        )}

        {activeTab === 'leaderboard' && (
          <Leaderboard initData={initData} currentUserTelegramId={user!.telegramId} />
        )}

        {activeTab === 'friends' && (
          <FriendsSection
            user={user!}
            initData={initData}
            triggerHaptic={triggerHaptic}
            webApp={webApp}
          />
        )}

        {activeTab === 'boosters' && (
          <AdSection
            user={user!}
            onAdCompleted={(updated) => {
              setUser(updated);
              setLocalBalance(updated.balance);
            }}
            initData={initData}
            triggerHaptic={triggerHaptic}
            triggerNotificationFeedback={triggerNotificationFeedback}
            isBoosterActive={isBoosterActive}
            boosterTimeLeft={boosterTimeLeft}
          />
        )}
      </main>

      {/* Navigation Tab Bar */}
      <nav className="fixed bottom-4 left-4 right-4 max-w-[calc(100%-2rem)] md:max-w-[416px] mx-auto glass-panel rounded-2xl flex justify-around items-center p-2 z-55">
        <button
          onClick={() => {
            triggerHaptic('soft');
            setActiveTab('clicker');
          }}
          className={`flex flex-col items-center justify-center space-y-1 w-16 py-1.5 rounded-xl transition-all ${
            activeTab === 'clicker' ? 'bg-cyan-500/10 text-cyan-400' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Coins size={20} className={activeTab === 'clicker' ? 'animate-pulse' : ''} />
          <span className="text-[9px] font-bold">Game</span>
        </button>

        <button
          onClick={() => {
            triggerHaptic('soft');
            setActiveTab('upgrades');
          }}
          className={`flex flex-col items-center justify-center space-y-1 w-16 py-1.5 rounded-xl transition-all ${
            activeTab === 'upgrades' ? 'bg-cyan-500/10 text-cyan-400' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <ShoppingBag size={20} />
          <span className="text-[9px] font-bold">Shop</span>
        </button>

        <button
          onClick={() => {
            triggerHaptic('soft');
            setActiveTab('leaderboard');
          }}
          className={`flex flex-col items-center justify-center space-y-1 w-16 py-1.5 rounded-xl transition-all ${
            activeTab === 'leaderboard' ? 'bg-cyan-500/10 text-cyan-400' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Trophy size={20} />
          <span className="text-[9px] font-bold">Ranks</span>
        </button>

        <button
          onClick={() => {
            triggerHaptic('soft');
            setActiveTab('friends');
          }}
          className={`flex flex-col items-center justify-center space-y-1 w-16 py-1.5 rounded-xl transition-all ${
            activeTab === 'friends' ? 'bg-cyan-500/10 text-cyan-400' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users size={20} className={activeTab === 'friends' ? 'animate-pulse' : ''} />
          <span className="text-[9px] font-bold">Friends</span>
        </button>

        <button
          onClick={() => {
            triggerHaptic('soft');
            setActiveTab('boosters');
          }}
          className={`flex flex-col items-center justify-center space-y-1 w-16 py-1.5 rounded-xl transition-all ${
            activeTab === 'boosters' ? 'bg-cyan-500/10 text-cyan-400' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Tv size={20} />
          <span className="text-[9px] font-bold">Boosts</span>
        </button>
      </nav>

      {/* Offline Earnings Modal */}
      {showOfflineModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center px-6">
          <div className="glass-panel border-cyan-500/30 rounded-3xl p-6 w-full max-w-sm relative overflow-hidden animate-[scaleUp_0.3s_ease-out]">
            {/* Ambient Background Light */}
            <div className="absolute inset-0 bg-gradient-to-b from-cyan-500/10 to-transparent pointer-events-none" />

            <button
              onClick={() => {
                triggerHaptic('medium');
                setShowOfflineModal(false);
              }}
              className="absolute top-4 right-4 text-slate-500 hover:text-white"
            >
              <X size={20} />
            </button>

            <div className="flex flex-col items-center text-center space-y-4 pt-3">
              <span className="text-[44px]">⛏️</span>
              <h2 className="text-xl font-black tracking-tight text-glow">OFFLINE EARNINGS</h2>
              <p className="text-slate-400 text-xs max-w-xs leading-relaxed">
                Welcome back! While you were away, your active mining farms gathered:
              </p>

              <div className="bg-slate-950/60 border border-white/5 w-full py-4 rounded-2xl flex items-center justify-center space-x-2">
                <span className="text-3xl font-black text-yellow-400 text-glow-gold">
                  + {offlineEarnings.toLocaleString()}
                </span>
                <TonIcon className="w-7 h-7" />
              </div>

              <button
                onClick={() => {
                  triggerHaptic('medium');
                  setShowOfflineModal(false);
                }}
                className="w-full py-3.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white font-bold rounded-2xl transition-all shadow-lg shadow-cyan-500/20"
              >
                Claim Earnings
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
export default App;
