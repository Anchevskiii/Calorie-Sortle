import { useEffect, useState } from 'react';
import { Card } from '@/components/reusable/Card';
import { EmptyState } from '@/components/reusable/EmptyState';
import { useAuth } from '@/context/AuthContext';
import { leaderboardService } from '@/services/leaderboardService';
import { GameHistoryEntry, getCriterionInfo, PlayerStats } from '@/types/domain';

const MODE_LABELS: Record<string, string> = {
  classic: 'Klasični',
  daily: 'Dnevni izziv',
  timed: 'Na čas',
};

export function ProfilePage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [history, setHistory] = useState<GameHistoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function load() {
      setIsLoading(true);
      try {
        const [statsData, historyData] = await Promise.all([
          leaderboardService.getPlayerStats(user!.id),
          leaderboardService.getPlayerHistory(user!.id),
        ]);
        if (!cancelled) {
          setStats(statsData);
          setHistory(historyData);
        }
      } catch {
        // Handled by apiClient toast
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900">{user.username}</h1>
        <p className="mt-1 text-sm text-stone-600">Osebna statistika in zgodovina odigranih iger.</p>
      </div>

      {isLoading ? (
        <Card>
          <p className="py-6 text-center text-sm text-stone-500">Nalaganje statistike …</p>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <p className="text-xs font-medium text-stone-500">Odigrane igre</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-stone-900">
                {stats?.gamesPlayed ?? 0}
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-stone-500">Najboljši rezultat</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-stone-900">
                {stats?.bestScore ?? 0}
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-stone-500">Povprečje</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-stone-900">
                {stats ? stats.averageScore.toFixed(1) : '0.0'}
              </p>
            </Card>
          </div>

          {stats && stats.accuracyByCriterion.length > 0 && (
            <Card title="Natančnost po kriterijih">
              <div className="space-y-3">
                {stats.accuracyByCriterion.map((item) => {
                  const info = getCriterionInfo(item.criterion);
                  const pct = Math.round(item.accuracy * 100);
                  return (
                    <div key={item.criterion} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium text-stone-800">{info.label}</span>
                        <span className="font-mono text-stone-600">
                          {pct}% ({item.rounds} rund)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-stone-100">
                        <div
                          className="h-full rounded-full bg-stone-900"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          <Card title="Zgodovina iger">
            {history.length === 0 ? (
              <EmptyState
                title="Še brez odigranih iger"
                description="Odigrajte prvo igro in tukaj se bo prikazala vaša zgodovina."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 text-xs font-medium text-stone-500">
                      <th className="py-2 pr-4">Način</th>
                      <th className="py-2 pr-4 text-right">Točke</th>
                      <th className="py-2 pr-4 text-right">Runde</th>
                      <th className="py-2 text-right">Datum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {history.map((game) => (
                      <tr key={game.gameId}>
                        <td className="py-2.5 pr-4 font-medium text-stone-900">
                          {MODE_LABELS[game.mode] ?? game.mode}
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono font-semibold text-stone-900">
                          {game.score}
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono text-stone-600">
                          {game.roundsCorrect}/{game.roundsPlayed}
                        </td>
                        <td className="py-2.5 text-right text-stone-500">
                          {new Date(game.playedAt).toLocaleDateString('sl-SI')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
