import { useState, useEffect } from 'react';
import { Users, Copy, Check, Share2, Loader2, UserPlus, Trophy, Medal } from 'lucide-react';
import type { User } from '../../../backend/src/shared/types';
import TonIcon from './TonIcon';

interface FriendsSectionProps {
  user: User;
  initData: string;
  triggerHaptic: (style?: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
  webApp: any;
}

interface FriendInfo {
  telegramId: string;
  username: string;
  firstName: string;
  balance: number;
  clicksCount: number;
  flaggedAsCheater: boolean;
  isCurrentUser?: boolean;
}

export function FriendsSection({ user, initData, triggerHaptic, webApp }: FriendsSectionProps) {
  const [friends, setFriends] = useState<FriendInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const botUsername = import.meta.env.VITE_BOT_USERNAME || 'tg_clicker_game_bot';
  const inviteLink = `https://t.me/${botUsername}/app?startapp=ref_${user.telegramId}`;
  const inviteText = `Play TG Clicker with me! Tap the Telegram logo and earn TG Tokens together! 🚀 Each active friend gives +0.5 Tap Value to BOTH of us!`;

  useEffect(() => {
    async function fetchFriends() {
      try {
        const response = await fetch(`${import.meta.env.VITE_API_URL}/api/friends`, {
          headers: {
            'Authorization': initData,
          },
        });
        if (!response.ok) throw new Error('Failed to fetch friends');
        const data = await response.json();
        setFriends(data);
      } catch (error) {
        console.error('Error fetching friends:', error);
      } finally {
        setLoading(false);
      }
    }
    if (initData) {
      fetchFriends();
    }
  }, [initData]);

  const handleShare = () => {
    triggerHaptic('medium');
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${encodeURIComponent(inviteText)}`;
    if (webApp && typeof webApp.openTelegramLink === 'function') {
      webApp.openTelegramLink(shareUrl);
    } else {
      window.open(shareUrl, '_blank');
    }
  };

  const handleCopy = () => {
    triggerHaptic('medium');
    navigator.clipboard.writeText(inviteLink).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const activeCount = user.activeReferralCount || 0;
  const currentBonus = user.referralBonus || 0;

  // Build leaderboard combining the user and their friends
  const leaderboardList: FriendInfo[] = [
    ...friends,
    {
      telegramId: user.telegramId,
      username: user.username || 'You',
      firstName: user.firstName || 'You',
      balance: user.balance,
      clicksCount: user.clicksCount,
      flaggedAsCheater: user.flaggedAsCheater,
      isCurrentUser: true,
    },
  ].sort((a, b) => b.balance - a.balance);

  const getRankBadge = (rank: number) => {
    if (rank === 1) return <Trophy size={16} className="text-yellow-500 fill-current" />;
    if (rank === 2) return <Medal size={16} className="text-slate-300 fill-current text-glow" />;
    if (rank === 3) return <Medal size={16} className="text-amber-600 fill-current" />;
    return <span className="text-slate-500 font-extrabold text-xs">#{rank}</span>;
  };

  return (
    <div className="space-y-4 pb-20 animate-[fadeIn_0.3s_ease-out]">
      {/* Title Header */}
      <div className="text-center py-2">
        <h2 className="text-2xl font-black tracking-tight text-glow flex items-center justify-center space-x-2">
          <Users className="text-cyan-400 animate-pulse" size={24} />
          <span>FRIENDS</span>
        </h2>
        <p className="text-slate-400 text-xs mt-1">Invite friends and climb the ranks together</p>
      </div>

      {/* The "Greed Trigger" Card */}
      <div className="relative glass-panel rounded-3xl p-5 border border-cyan-500/20 overflow-hidden shadow-lg shadow-cyan-500/5">
        <div className="absolute inset-0 bg-gradient-to-tr from-cyan-500/5 to-transparent pointer-events-none" />
        <div className="flex justify-between items-start">
          <div className="space-y-1 max-w-[70%]">
            <h3 className="font-extrabold text-sm text-cyan-400 uppercase tracking-wider">
              Invite Friends, Multiply Earnings!
            </h3>
            <p className="text-slate-300 text-xs leading-relaxed">
              Each active friend gives <span className="text-yellow-400 font-black">+0.5 Tap Value</span> to <span className="text-white font-bold">BOTH</span> of you!
            </p>
            <p className="text-[10px] text-slate-500">
              *Friends become active once they reach 100 clicks. Max 10 active friends (+5.0 Tap Value).
            </p>
          </div>
          <div className="bg-slate-950/60 border border-white/5 rounded-2xl p-3 text-center flex flex-col justify-center items-center">
            <span className="text-[10px] text-slate-500 font-bold uppercase leading-none">Active Bonus</span>
            <span className="text-cyan-400 font-black text-lg mt-1 text-glow">
              +{currentBonus.toFixed(1)}
            </span>
            <span className="text-[8px] text-slate-400 mt-0.5 leading-none">Tap Value</span>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mt-4 space-y-1">
          <div className="flex justify-between text-[10px] text-slate-400 font-bold">
            <span>Active Friends Bonus Progress</span>
            <span>{activeCount} / 10 Active</span>
          </div>
          <div className="w-full bg-slate-950/60 rounded-full h-2 overflow-hidden border border-white/5">
            <div
              className="bg-gradient-to-r from-cyan-500 to-blue-500 h-full rounded-full transition-all duration-500 ease-out"
              style={{ width: `${Math.min((activeCount / 10) * 100, 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-4 gap-2.5">
        <button
          onClick={handleShare}
          className="col-span-3 py-3.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white font-black rounded-2xl transition-all shadow-md shadow-cyan-500/10 flex items-center justify-center space-x-2 text-sm uppercase tracking-wide"
        >
          <UserPlus size={18} />
          <span>Invite a Friend</span>
        </button>

        <button
          onClick={handleCopy}
          className={`py-3.5 rounded-2xl border transition-all flex items-center justify-center ${
            copied
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'glass-panel border-white/10 text-slate-300 hover:text-white'
          }`}
          title="Copy invite link"
        >
          {copied ? <Check size={18} className="animate-bounce" /> : <Copy size={18} />}
        </button>
      </div>

      {/* Friends Leaderboard / List */}
      <div className="space-y-2">
        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">
          Friends Leaderboard ({friends.length})
        </h4>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-10 space-y-2">
            <Loader2 className="animate-spin text-cyan-400" size={24} />
            <p className="text-slate-500 text-[11px]">Loading friend ranks...</p>
          </div>
        ) : friends.length === 0 ? (
          <div className="glass-panel rounded-3xl p-8 text-center border border-white/5">
            <Share2 className="text-slate-600 mx-auto mb-3" size={32} />
            <p className="text-slate-400 font-bold text-sm">No friends referred yet</p>
            <p className="text-slate-500 text-[11px] mt-1 max-w-xs mx-auto">
              Share your referral link. As soon as your friends join and reach 100 clicks, you will both unlock a permanent +0.5 Tap Value!
            </p>
          </div>
        ) : (
          <div className="glass-panel rounded-3xl border border-white/10 overflow-hidden divide-y divide-white/5">
            {leaderboardList.map((player, index) => {
              const rank = index + 1;
              const isCurrentUser = player.isCurrentUser;
              const isFriendActive = !isCurrentUser && player.clicksCount >= 100;

              return (
                <div
                  key={player.telegramId}
                  className={`flex items-center justify-between p-4 transition-all duration-300 ${
                    isCurrentUser ? 'bg-cyan-500/10 border-l-4 border-l-cyan-400' : ''
                  }`}
                >
                  {/* Left rank and username details */}
                  <div className="flex items-center space-x-3 max-w-[65%]">
                    <div className="w-6 flex justify-center">{getRankBadge(rank)}</div>
                    
                    <div className="w-8 h-8 rounded-full bg-slate-900 border border-white/10 flex items-center justify-center text-xs font-black uppercase text-glow">
                      {player.firstName[0] || 'C'}
                    </div>

                    <div className="truncate">
                      <div className="font-extrabold text-sm flex items-center space-x-1.5">
                        <span className="truncate">{player.firstName}</span>
                        {isCurrentUser && (
                          <span className="bg-cyan-500/20 text-cyan-400 text-[8px] px-1.5 py-0.5 rounded font-black uppercase leading-none">
                            You
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate mt-0.5">
                        @{player.username || 'anon'}
                      </div>
                    </div>
                  </div>

                  {/* Right balance & active referral badge */}
                  <div className="text-right flex flex-col items-end space-y-1">
                    <div className="font-black text-sm text-slate-200 flex items-center">
                      <TonIcon className="w-3.5 h-3.5 mr-1" />
                      {player.balance >= 1e6
                        ? `${(player.balance / 1e6).toFixed(1)}M`
                        : player.balance.toLocaleString()}
                    </div>

                    {!isCurrentUser && (
                      <div className="flex items-center">
                        {isFriendActive ? (
                          <span className="bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[8px] px-1.5 py-0.5 rounded-full font-black uppercase leading-none">
                            +0.5 Active
                          </span>
                        ) : (
                          <span className="bg-slate-900 text-slate-500 text-[8px] px-1.5 py-0.5 rounded-full font-bold leading-none">
                            Clicks: {player.clicksCount}/100
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
export default FriendsSection;
