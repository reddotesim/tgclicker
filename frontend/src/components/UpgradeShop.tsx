import { useState } from 'react';
import { Zap, Bot, Database, Sparkles, Loader2 } from 'lucide-react';
import type { User } from '../../../backend/src/shared/types';
import { UPGRADES, getUpgradeCost, getUpgradeEffect } from '../../../backend/src/shared/types';
import confetti from 'canvas-confetti';
import TonIcon from './TonIcon';

interface UpgradeShopProps {
  user: User;
  onUpgradePurchased: (updatedUser: User) => void;
  initData: string;
  triggerHaptic: (style?: any) => void;
  triggerNotificationFeedback: (type: any) => void;
}

export function UpgradeShop({
  user,
  onUpgradePurchased,
  initData,
  triggerHaptic,
  triggerNotificationFeedback,
}: UpgradeShopProps) {
  const [buyingId, setBuyingId] = useState<string | null>(null);

  const handleBuy = async (upgradeId: string) => {
    const level = user.upgrades[upgradeId] || 0;
    const cost = getUpgradeCost(upgradeId, level);

    if (user.balance < cost) {
      triggerNotificationFeedback('warning');
      return;
    }

    setBuyingId(upgradeId);
    triggerHaptic('medium');

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/upgrades`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': initData,
        },
        body: JSON.stringify({ upgradeId }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Upgrade purchase failed');
      }

      const updatedUser = await response.json();
      onUpgradePurchased(updatedUser);
      triggerNotificationFeedback('success');

      // Trigger standard confetti blast for satisfying upgrade feel
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.8 },
        colors: ['#0098EA', '#38bdf8', '#fbbf24'],
      });
    } catch (error: any) {
      console.error('Upgrade purchase error:', error);
      triggerNotificationFeedback('error');
      alert(error.message || 'Failed to complete upgrade.');
    } finally {
      setBuyingId(null);
    }
  };

  const getIcon = (id: string) => {
    switch (id) {
      case 'multitap':
        return <Zap className="text-cyan-400" size={24} />;
      case 'auto_clicker':
        return <Bot className="text-purple-400" size={24} />;
      case 'ton_mine':
        return <Database className="text-amber-400" size={24} />;
      default:
        return <Sparkles className="text-slate-400" size={24} />;
    }
  };

  return (
    <div className="space-y-4 pb-20">
      <div className="text-center py-2">
        <h2 className="text-2xl font-black tracking-tight text-glow">UPGRADE SHOP</h2>
        <p className="text-slate-400 text-xs mt-1">Enhance your tap power and auto mining operations</p>
      </div>

      {Object.values(UPGRADES).map((upgrade) => {
        const level = user.upgrades[upgrade.id] || 0;
        const cost = getUpgradeCost(upgrade.id, level);
        const canAfford = user.balance >= cost;
        const currentEffect = getUpgradeEffect(upgrade.id, level);
        const nextEffect = getUpgradeEffect(upgrade.id, level + 1);
        const loading = buyingId === upgrade.id;

        return (
          <div
            key={upgrade.id}
            className="glass-panel rounded-3xl p-5 border border-white/10 flex items-center justify-between hover:bg-slate-900/80 transition-colors"
          >
            <div className="flex items-center space-x-4">
              <div className="bg-slate-950/80 p-3.5 rounded-2xl border border-white/5 shadow-inner">
                {getIcon(upgrade.id)}
              </div>

              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="font-bold text-base leading-tight">{upgrade.name}</h3>
                  <span className="bg-white/10 text-white/80 text-[10px] px-2 py-0.5 rounded-full font-extrabold uppercase tracking-wider">
                    Lvl {level}
                  </span>
                </div>
                <p className="text-slate-400 text-xs mt-0.5 max-w-[200px] leading-snug">
                  {upgrade.description}
                </p>
                <div className="text-[10px] text-slate-500 mt-1.5 flex items-center space-x-1">
                  <span>Current: </span>
                  <span className="font-semibold text-slate-300">
                    {upgrade.type === 'click' ? `+${parseFloat(currentEffect.toFixed(2))} per tap` : `+${currentEffect.toLocaleString()}/hr`}
                  </span>
                  <span> → Next: </span>
                  <span className="font-semibold text-cyan-400">
                    {upgrade.type === 'click' ? `+${parseFloat(nextEffect.toFixed(2))}` : `+${nextEffect.toLocaleString()}/hr`}
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={() => handleBuy(upgrade.id)}
              disabled={loading || !canAfford}
              className={`px-4 py-3 rounded-2xl font-black text-xs flex flex-col items-center justify-center min-w-[95px] h-[54px] shadow-md border ${
                loading
                  ? 'bg-slate-800 border-white/5 text-slate-400 cursor-not-allowed'
                  : !canAfford
                  ? 'bg-slate-900 border-white/5 text-slate-500 cursor-not-allowed'
                  : 'bg-gradient-to-br from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white border-cyan-400/20 active:scale-95 transition-transform'
              }`}
            >
              {loading ? (
                <Loader2 className="animate-spin" size={16} />
              ) : (
                <>
                  <span className="uppercase text-[9px] text-white/60 tracking-wider">Upgrade</span>
                  <span className="font-extrabold text-[12px] mt-0.5 flex items-center justify-center">
                    <TonIcon className="w-3.5 h-3.5 mr-1" />
                    {cost >= 1e6 ? `${(cost / 1e6).toFixed(1)}M` : cost.toLocaleString()}
                  </span>
                </>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}
export default UpgradeShop;
