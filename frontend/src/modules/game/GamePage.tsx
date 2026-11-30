import {
  closestCenter,
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Heart, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/reusable/Button';
import { Card } from '@/components/reusable/Card';
import { useAuth } from '@/context/AuthContext';
import { SortableFoodCard } from '@/modules/game/SortableFoodCard';
import { gameService } from '@/services/gameService';
import {
  CRITERIA,
  CriterionKey,
  GameFoodItem,
  GameMode,
  GameSession,
  getCriterionInfo,
  RoundAnswerResult,
} from '@/types/domain';

const MODE_OPTIONS: Array<{ value: GameMode; label: string; description: string }> = [
  { value: 'classic', label: 'Klasični', description: '3 življenja, stopnjevanje težavnosti.' },
  { value: 'daily', label: 'Dnevni izziv', description: 'Isti izziv za vse igralce enkrat na dan.' },
  { value: 'timed', label: 'Na čas', description: '60 sekund za čim več pravilnih rund.' },
];

export function GamePage() {
  const { user } = useAuth();
  const [selectedMode, setSelectedMode] = useState<GameMode>('classic');
  const [selectedCriterion, setSelectedCriterion] = useState<CriterionKey | ''>('');
  const [session, setSession] = useState<GameSession | null>(null);
  const [foods, setFoods] = useState<GameFoodItem[]>([]);
  const [roundResult, setRoundResult] = useState<RoundAnswerResult | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    if (!session?.endsAt || session.status === 'finished') {
      setSecondsLeft(null);
      return;
    }
    const updateTimer = () => {
      const diff = Math.max(0, Math.ceil((new Date(session.endsAt!).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    updateTimer();
    const interval = setInterval(updateTimer, 500);
    return () => clearInterval(interval);
  }, [session?.endsAt, session?.status]);

  async function handleStartGame() {
    setIsBusy(true);
    setRoundResult(null);
    try {
      const started = await gameService.startGame(
        selectedMode,
        selectedCriterion ? selectedCriterion : undefined,
      );
      setSession(started);
      setFoods(started.round?.foods ?? []);
    } catch {
      // Handled by apiClient toast
    } finally {
      setIsBusy(false);
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setFoods((items) => {
      const oldIndex = items.findIndex((i) => i.id === active.id);
      const newIndex = items.findIndex((i) => i.id === over.id);
      return arrayMove(items, oldIndex, newIndex);
    });
  }

  async function handleSubmitOrder() {
    if (!session?.round) return;
    setIsBusy(true);
    try {
      const result = await gameService.submitRound(
        session.gameId,
        session.round.number,
        foods.map((f) => f.id),
      );
      setRoundResult(result);
      setSession((prev) =>
        prev
          ? {
              ...prev,
              score: result.totalScore,
              lives: result.lives,
              endsAt: result.endsAt,
              status: result.gameFinished ? 'finished' : 'active',
            }
          : null,
      );
    } catch {
      // Handled by apiClient toast
    } finally {
      setIsBusy(false);
    }
  }

  function handleNextRound() {
    if (!roundResult?.nextRound) return;
    const next = roundResult.nextRound;
    setSession((prev) => (prev ? { ...prev, round: next } : null));
    setFoods(next.foods);
    setRoundResult(null);
  }

  async function handleFinishEarly() {
    if (!session) return;
    setIsBusy(true);
    try {
      const finished = await gameService.finishGame(session.gameId);
      setSession(finished);
    } catch {
      // Handled by apiClient toast
    } finally {
      setIsBusy(false);
    }
  }

  if (!session) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
            Razvrsti živila po vrednosti
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Živila z vlečenjem uredi od najmanjše do največje vrednosti na 100 g.
          </p>
        </div>

        <Card title="Izberi način igre">
          <div className="grid gap-3 sm:grid-cols-3">
            {MODE_OPTIONS.map((mode) => {
              const active = selectedMode === mode.value;
              return (
                <button
                  key={mode.value}
                  type="button"
                  onClick={() => setSelectedMode(mode.value)}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    active
                      ? 'border-stone-900 bg-stone-50'
                      : 'border-stone-200 bg-white hover:border-stone-300'
                  }`}
                >
                  <p className="text-sm font-semibold text-stone-900">{mode.label}</p>
                  <p className="mt-1 text-xs text-stone-500">{mode.description}</p>
                </button>
              );
            })}
          </div>

          {selectedMode !== 'daily' && (
            <div className="mt-5">
              <label className="block space-y-1.5">
                <span className="block text-sm font-medium text-stone-700">
                  Kriterij (neobvezno)
                </span>
                <select
                  value={selectedCriterion}
                  onChange={(e) => setSelectedCriterion(e.target.value as CriterionKey | '')}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-900 focus:outline-none sm:max-w-xs"
                >
                  <option value="">Naključen kriterij</option>
                  {CRITERIA.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label} ({c.unit})
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <div className="mt-6 flex items-center gap-4">
            {user ? (
              <Button onClick={handleStartGame} isLoading={isBusy}>
                Začni igro
              </Button>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-stone-50 hover:bg-stone-800"
              >
                Prijavi se za igranje
              </Link>
            )}
          </div>
        </Card>
      </div>
    );
  }

  const currentRound = session.round;
  const criterionInfo = getCriterionInfo(currentRound?.criterion ?? 'calories');
  const valueByFoodId = new Map(roundResult?.values.map((v) => [v.foodId, v.value]) ?? []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-200 bg-white px-5 py-3.5">
        <div className="flex items-center gap-6">
          <div>
            <p className="text-xs text-stone-500">Točke</p>
            <p className="font-mono text-lg font-semibold text-stone-900">{session.score}</p>
          </div>
          {session.lives !== null && (
            <div>
              <p className="text-xs text-stone-500">Življenja</p>
              <div className="mt-0.5 flex items-center gap-1">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <Heart
                    key={idx}
                    className={`h-4 w-4 ${
                      idx < (session.lives ?? 0)
                        ? 'fill-stone-900 text-stone-900'
                        : 'text-stone-300'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
          {secondsLeft !== null && (
            <div>
              <p className="text-xs text-stone-500">Preostali čas</p>
              <p className="flex items-center gap-1 font-mono text-lg font-semibold text-stone-900">
                <Timer className="h-4 w-4 text-stone-500" />
                {secondsLeft}s
              </p>
            </div>
          )}
        </div>

        <Button variant="ghost" onClick={handleFinishEarly} disabled={isBusy || session.status === 'finished'}>
          Zaključi igro
        </Button>
      </div>

      {session.status === 'finished' && !roundResult?.nextRound ? (
        <Card
          title="Igra zaključena"
          subtitle={`Dosegli ste ${session.score} točk.`}
          action={
            <Button onClick={() => setSession(null)} variant="secondary">
              Nova igra
            </Button>
          }
        >
          <p className="text-sm text-stone-600">
            Rezultat je shranjen. Ogledate si ga lahko na{' '}
            <Link to="/leaderboard" className="font-medium text-stone-900 underline underline-offset-4">
              lestvici rezultatov
            </Link>
            .
          </p>
        </Card>
      ) : (
        currentRound && (
          <Card
            title={`Runda ${currentRound.number}: ${criterionInfo.label}`}
            subtitle={`Razvrsti od najmanjše do največje vrednosti (${criterionInfo.unit}).`}
          >
            <div className="mb-2 flex justify-between text-xs font-medium text-stone-400">
              <span>Najmanj</span>
              <span>Vleci kartice za razvrstitev</span>
            </div>

            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext items={foods.map((f) => f.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-2.5">
                  {foods.map((food, idx) => (
                    <SortableFoodCard
                      key={food.id}
                      food={food}
                      index={idx}
                      disabled={Boolean(roundResult) || isBusy}
                      revealedValue={valueByFoodId.get(food.id)}
                      unit={criterionInfo.unit}
                      isCorrectPosition={
                        roundResult ? roundResult.correctOrder[idx] === food.id : undefined
                      }
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>

            <div className="mt-2 flex justify-between text-xs font-medium text-stone-400">
              <span>Največ</span>
            </div>

            <div className="mt-6 flex items-center justify-between gap-4">
              {roundResult ? (
                <>
                  <p className="text-sm font-medium text-stone-900">
                    {roundResult.correct
                      ? `Pravilno! +${roundResult.pointsEarned} točk.`
                      : `Napačen vrstni red. +${roundResult.pointsEarned} točk.`}
                  </p>
                  {roundResult.gameFinished ? (
                    <Button onClick={() => setSession(null)}>Igraj znova</Button>
                  ) : (
                    <Button onClick={handleNextRound}>Naslednja runda</Button>
                  )}
                </>
              ) : (
                <Button onClick={handleSubmitOrder} isLoading={isBusy}>
                  Oddaj vrstni red
                </Button>
              )}
            </div>
          </Card>
        )
      )}
    </div>
  );
}
