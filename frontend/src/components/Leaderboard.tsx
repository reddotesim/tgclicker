import { useState, useEffect } from 'react';
import { Trophy, Medal, Loader2, Award } from 'lucide-react';
import TonIcon from './TonIcon';

interface LeaderboardUser {
  telegramId: string;
  username: string;
  firstName: string;
  balance: number;
  passiveIncomePerHour: number;
}

interface LeaderboardProps {
  initData: string;
  currentUserTelegramId: string;
}

export function Leaderboard({ initData, currentUserTelegramId }: LeaderboardProps) {
  const [list, setList] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchLeaderboard() {
      try {
        const response = await fetch(`${import.meta.env.VITE_API_URL}/api/leaderboard`, {
          headers: {
            'Authorization': initData,
          },
        });
        if (!response.ok) throw new Error('Failed to fetch leaderboard');
        const data = await response.json();
        setList(data);
      } catch (error) {
        console.error('Error fetching leaderboard:', error);
      } finally {
        setLoading(false);
      }
    }
    fetchLeaderboard();
  }, [initData]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 space-y-3">
        <Loader2 className="animate-spin text-cyan-400" size={36} />
        <p className="text-slate-400 text-sm">Gathering clickers...</p>
      </div>
    );
  }

  // Split top 3 from others for the podium visual
  const top3 = list.slice(0, 3);
  const remainder = list.slice(3);

  const getRankBadge = (rank: number) => {
    if (rank === 1) return <Trophy size={16} className="text-yellow-500 fill-current" />;
    if (rank === 2) return <Medal size={16} className="text-slate-300 fill-current" />;
    if (rank === 3) return <Medal size={16} className="text-amber-650 fill-current" />;
    return <span className="text-slate-500 font-extrabold text-xs">#{rank}</span>;
  };

  return (
    <div className="space-y-4 pb-20">
      <div className="text-center py-2">
        <h2 className="text-2xl font-black tracking-tight text-glow flex items-center justify-center space-x-2">
          <Trophy className="text-yellow-400 animate-bounce" size={24} />
          <span>LEADERBOARD</span>
        </h2>
        <p className="text-slate-400 text-xs mt-1">Global ranking of the top active miners</p>
      </div>

      {list.length === 0 ? (
        <div className="glass-panel rounded-3xl p-10 text-center border border-white/5">
          <Award className="text-slate-600 mx-auto mb-3" size={48} />
          <p className="text-slate-400 font-semibold">No clickers recorded yet.</p>
          <p className="text-slate-600 text-xs mt-1">Be the first to click and claim rank #1!</p>
        </div>
      ) : (
        <>
          {/* Top 3 Podium Cards */}
          {top3.length > 0 && (
            <div className="grid grid-cols-3 gap-3 pt-4 items-end">
              {/* Rank 2 */}
              {top3[1] && (
                <div className="flex flex-col items-center">
                  <div className="relative glass-panel rounded-2xl p-4 border border-white/10 w-full text-center flex flex-col items-center h-32 justify-center shadow-lg">
                    <div className="absolute -top-3 w-7 h-7 rounded-full bg-gradient-to-r from-slate-300 to-slate-400 border border-slate-200 text-slate-900 flex items-center justify-center text-xs font-black">
                      2
                    </div>
                    <span className="font-extrabold text-xs truncate max-w-full text-slate-300">
                      {top3[1].firstName}
                    </span>
                    <span className="text-[9px] text-slate-500 truncate max-w-full">
                      @{top3[1].username || 'anon'}
                    </span>
                    <span className="font-black text-xs text-slate-200 mt-2 flex items-center justify-center">
                      <TonIcon className="w-3 h-3 mr-1" />
                      {top3[1].balance >= 1e6 ? `${(top3[1].balance / 1e6).toFixed(1)}M` : top3[1].balance.toLocaleString()}
                    </span>
                  </div>
                </div>
              )}

              {/* Rank 1 */}
              {top3[0] && (
                <div className="flex flex-col items-center">
                  <div className="relative bg-gradient-to-b from-yellow-500/10 to-transparent rounded-3xl p-5 border-2 border-yellow-500/30 w-full text-center flex flex-col items-center h-40 justify-center shadow-xl shadow-yellow-500/5">
                    <div className="absolute -top-4 w-9 h-9 rounded-full bg-gradient-to-r from-amber-400 to-yellow-500 border-2 border-yellow-300 text-slate-950 flex items-center justify-center text-sm font-black animate-pulse">
                      👑
                    </div>
                    <span className="font-black text-sm truncate max-w-full text-yellow-400">
                      {top3[0].firstName}
                    </span>
                    <span className="text-[10px] text-slate-400 truncate max-w-full">
                      @{top3[0].username || 'anon'}
                    </span>
                    <span className="font-black text-sm text-yellow-300 mt-3 text-glow-gold flex items-center justify-center">
                      <TonIcon className="w-3.5 h-3.5 mr-1" />
                      {top3[0].balance >= 1e6 ? `${(top3[0].balance / 1e6).toFixed(1)}M` : top3[0].balance.toLocaleString()}
                    </span>
                  </div>
                </div>
              )}

              {/* Rank 3 */}
              {top3[2] && (
                <div className="flex flex-col items-center">
                  <div className="relative glass-panel rounded-2xl p-4 border border-white/10 w-full text-center flex flex-col items-center h-28 justify-center shadow-md">
                    <div className="absolute -top-3 w-7 h-7 rounded-full bg-gradient-to-r from-amber-600 to-amber-700 border border-amber-500 text-amber-100 flex items-center justify-center text-xs font-black">
                      3
                    </div>
                    <span className="font-extrabold text-xs truncate max-w-full text-amber-200">
                      {top3[2].firstName}
                    </span>
                    <span className="text-[9px] text-slate-500 truncate max-w-full">
                      @{top3[2].username || 'anon'}
                    </span>
                    <span className="font-black text-xs text-amber-100 mt-2 flex items-center justify-center">
                      <TonIcon className="w-3 h-3 mr-1" />
                      {top3[2].balance >= 1e6 ? `${(top3[2].balance / 1e6).toFixed(1)}M` : top3[2].balance.toLocaleString()}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Remaining Rankings List */}
          {remainder.length > 0 && (
            <div className="glass-panel rounded-3xl border border-white/10 overflow-hidden divide-y divide-white/5">
              {remainder.map((player, index) => {
                const rank = index + 4;
                const isCurrentUser = player.telegramId === currentUserTelegramId;

                return (
                  <div
                    key={player.telegramId}
                    className={`flex items-center justify-between p-4 ${
                      isCurrentUser ? 'bg-cyan-500/10 border-l-4 border-l-cyan-400' : ''
                    }`}
                  >
                    <div className="flex items-center space-x-4">
                      <div className="w-8 flex justify-center">{getRankBadge(rank)}</div>
                      <div>
                        <div className="font-bold text-sm flex items-center space-x-1.5">
                          <span>{player.firstName}</span>
                          {isCurrentUser && (
                            <span className="bg-cyan-500/20 text-cyan-400 text-[9px] px-1.5 py-0.5 rounded font-black uppercase">
                              You
                            </span>
                          )}
                        </div>
                        <div className="text-slate-500 text-xs">@{player.username || 'anon'}</div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="font-black text-sm text-slate-200 flex items-center justify-end">
                        <TonIcon className="w-3.5 h-3.5 mr-1" />
                        {player.balance >= 1e6 ? `${(player.balance / 1e6).toFixed(1)}M` : player.balance.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        +{player.passiveIncomePerHour.toLocaleString()}/hr
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
export default Leaderboard;
