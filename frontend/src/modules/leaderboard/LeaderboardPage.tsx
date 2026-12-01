import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { LeaderboardEntry } from '@/interfaces/leaderboard.interface';
import { leaderboardService } from '@/services/leaderboard.service';
import { GameMode } from '@/types/game.type';
import { LeaderboardPeriod } from '@/types/leaderboard.type';
import { formatDateSl } from '@/utils/format';

const MODE_TABS: Array<{ value: GameMode; label: string }> = [
  { value: 'classic', label: 'Klasični' },
  { value: 'timed', label: 'Na čas' },
  { value: 'daily', label: 'Dnevni izziv' },
];

const PERIOD_OPTIONS: Array<{ value: LeaderboardPeriod; label: string }> = [
  { value: 'day', label: 'Danes' },
  { value: 'week', label: 'Ta teden' },
  { value: 'all', label: 'Vse' },
];

export function LeaderboardPage() {
  const [mode, setMode] = useState<GameMode>('classic');
  const [period, setPeriod] = useState<LeaderboardPeriod>('all');
  const [dailyDate, setDailyDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setIsLoading(true);
      try {
        const data =
          mode === 'daily'
            ? await leaderboardService.getDailyLeaderboard(dailyDate)
            : await leaderboardService.getLeaderboard(mode, period);
        if (!cancelled) {
          setEntries(data);
        }
      } catch {
        if (!cancelled) {
          setEntries([]);
        }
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
  }, [mode, period, dailyDate]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900">Lestvice</h1>
        <p className="mt-1 text-sm text-stone-600">Najboljši rezultati po načinu igre in obdobju.</p>
      </div>

      <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-stone-200 bg-stone-50 p-1">
            {MODE_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setMode(tab.value)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  mode === tab.value
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {mode === 'daily' ? (
            <input
              type="date"
              value={dailyDate}
              onChange={(e) => setDailyDate(e.target.value)}
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm text-stone-900 focus:border-stone-900 focus:outline-none"
            />
          ) : (
            <div className="inline-flex rounded-lg border border-stone-200 bg-stone-50 p-1">
              {PERIOD_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPeriod(opt.value)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    period === opt.value
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {isLoading ? (
          <p className="py-8 text-center text-sm text-stone-500">Nalaganje lestvice …</p>
        ) : entries.length === 0 ? (
          <EmptyState
            title="Ni rezultatov"
            description="Za izbrani način in obdobje še ni zabeleženih iger."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-xs font-medium text-stone-500">
                  <th className="py-2.5 pr-4">#</th>
                  <th className="py-2.5 pr-4">Igralec</th>
                  <th className="py-2.5 pr-4 text-right">Točke</th>
                  <th className="py-2.5 pr-4 text-right">Runde</th>
                  <th className="py-2.5 text-right">Datum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {entries.map((entry, idx) => (
                  <tr key={`${entry.userId}-${entry.playedAt}-${idx}`}>
                    <td className="py-3 pr-4 font-mono text-stone-500">{entry.rank ?? idx + 1}</td>
                    <td className="py-3 pr-4 font-medium text-stone-900">{entry.username}</td>
                    <td className="py-3 pr-4 text-right font-mono font-semibold text-stone-900">
                      {entry.score}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-stone-600">
                      {entry.roundsCorrect}/{entry.roundsPlayed}
                    </td>
                    <td className="py-3 text-right text-stone-500">
                      {formatDateSl(entry.playedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
