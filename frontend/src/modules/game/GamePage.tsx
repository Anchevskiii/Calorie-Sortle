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
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/context/AuthContext';
import {
  AnswerResponse,
  GameFoodItem,
  GameRound,
  GameState,
} from '@/interfaces/game.interface';
import { SortableFoodCard } from '@/modules/game/SortableFoodCard';
import { gameService } from '@/services/game.service';
import { CriterionKey, GameMode } from '@/types/game.type';
import { CRITERIA, getCriterionInfo } from '@/utils/criteria';

const MODE_OPTIONS: Array<{ value: GameMode; label: string; description: string }> = [
  { value: 'classic', label: 'Klasični', description: '3 življenja, stopnjevanje težavnosti.' },
  { value: 'daily', label: 'Dnevni izziv', description: 'Isti izziv za vse igralce enkrat na dan.' },
  { value: 'timed', label: 'Na čas', description: '60 sekund za čim več pravilnih rund.' },
];

export function GamePage() {
  const { user } = useAuth();
  const [selectedMode, setSelectedMode] = useState<GameMode>('classic');
  const [selectedCriterion, setSelectedCriterion] = useState<CriterionKey | ''>('');
  const [game, setGame] = useState<GameState | null>(null);
  const [round, setRound] = useState<GameRound | null>(null);
  const [foods, setFoods] = useState<GameFoodItem[]>([]);
  const [answer, setAnswer] = useState<AnswerResponse | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    if (!game?.endsAt || game.status !== 'active') {
      setSecondsLeft(null);
      return;
    }
    const updateTimer = () => {
      const diff = Math.max(0, Math.ceil((new Date(game.endsAt!).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    updateTimer();
    const interval = setInterval(updateTimer, 500);
    return () => clearInterval(interval);
  }, [game?.endsAt, game?.status]);

  async function handleStartGame() {
    setIsBusy(true);
    setAnswer(null);
    try {
      const started = await gameService.startGame(
        selectedMode,
        selectedCriterion ? [selectedCriterion] : undefined,
      );
      setGame(started.game);
      setRound(started.round);
      setFoods(started.round.foods);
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
    if (!game || !round) return;
    setIsBusy(true);
    try {
      const response = await gameService.submitRound(
        game.id,
        round.number,
        foods.map((f) => f.id),
      );
      setAnswer(response);
      setGame(response.game);
    } catch {
      // Handled by apiClient toast
    } finally {
      setIsBusy(false);
    }
  }

  async function handleNextRound() {
    if (!game || !answer) return;
    if (answer.nextRound) {
      setRound(answer.nextRound);
      setFoods(answer.nextRound.foods);
      setAnswer(null);
      return;
    }

    setIsBusy(true);
    try {
      const current = await gameService.getCurrentRound(game.id);
      setRound(current);
      setFoods(current.foods);
      setAnswer(null);
    } catch {
      // Handled by apiClient toast
    } finally {
      setIsBusy(false);
    }
  }

  async function handleAbandonGame() {
    if (!game) return;
    setIsBusy(true);
    try {
      await gameService.abandonGame(game.id);
      setGame(null);
      setRound(null);
      setFoods([]);
      setAnswer(null);
    } catch {
      // Handled by apiClient toast
    } finally {
      setIsBusy(false);
    }
  }

  function resetToMenu() {
    setGame(null);
    setRound(null);
    setFoods([]);
    setAnswer(null);
  }

  if (!game) {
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
                  <option value="">Vsi kriteriji (naključno)</option>
                  {CRITERIA.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label} ({c.unit})
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Button onClick={handleStartGame} isLoading={isBusy}>
              Začni igro
            </Button>
            {!user && (
              <p className="text-xs text-stone-500">
                Igrate kot gost.{' '}
                <Link to="/login" className="font-medium text-stone-900 underline underline-offset-4">
                  Prijavite se
                </Link>{' '}
                za shranjevanje rezultatov in profil.
              </p>
            )}
          </div>
        </Card>
      </div>
    );
  }

  const criterionLabel = round?.criterionNameSl ?? getCriterionInfo(round?.criterion ?? 'calories').label;
  const criterionUnit = round?.unit ?? 'g';
  const valueByFoodId = new Map(answer?.result.foods.map((f) => [f.id, f.value]) ?? []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-200 bg-white px-5 py-3.5">
        <div className="flex items-center gap-6">
          <div>
            <p className="text-xs text-stone-500">Točke</p>
            <p className="font-mono text-lg font-semibold text-stone-900">{game.score}</p>
          </div>
          {game.lives !== null && (
            <div>
              <p className="text-xs text-stone-500">Življenja</p>
              <div className="mt-0.5 flex items-center gap-1">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <Heart
                    key={idx}
                    className={`h-4 w-4 ${
                      idx < (game.lives ?? 0)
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

        <Button variant="ghost" onClick={handleAbandonGame} disabled={isBusy || game.status !== 'active'}>
          Prekini igro
        </Button>
      </div>

      {game.status !== 'active' && !answer ? (
        <Card
          title="Igra zaključena"
          subtitle={`Dosegli ste ${game.score} točk.`}
          action={
            <Button onClick={resetToMenu} variant="secondary">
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
        round && (
          <Card
            title={`Runda ${round.number}${round.totalRounds ? ` / ${round.totalRounds}` : ''}: ${criterionLabel}`}
            subtitle={`Razvrsti od najmanjše do največje vrednosti (${criterionUnit} / 100 g).`}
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
                      disabled={Boolean(answer) || isBusy}
                      revealedValue={valueByFoodId.get(food.id)}
                      unit={criterionUnit}
                      isCorrectPosition={
                        answer ? answer.result.correctOrder[idx] === food.id : undefined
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
              {answer ? (
                <>
                  <p className="text-sm font-medium text-stone-900">
                    {answer.result.fullyCorrect
                      ? `Pravilno! +${answer.result.points} točk.`
                      : `Pravilnih mest: ${answer.result.correctPositions}. +${answer.result.points} točk.`}
                  </p>
                  {game.status !== 'active' ? (
                    <Button onClick={resetToMenu}>Igraj znova</Button>
                  ) : (
                    <Button onClick={handleNextRound} isLoading={isBusy}>
                      Naslednja runda
                    </Button>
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
