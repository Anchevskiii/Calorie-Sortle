import axios from 'axios';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import {
  AdminDashboard,
  AuditLogEntry,
  FoodCategory,
  UsdaSearchItem,
  UsdaSearchResponse,
} from '@/interfaces/admin.interface';
import { adminService } from '@/services/admin.service';
import { CriterionKey } from '@/types/game.type';
import { CRITERIA, getCriterionInfo } from '@/utils/criteria';
import { extractApiErrorMessage } from '@/utils/error';
import { formatDateTimeSl } from '@/utils/format';

interface RoundDraft {
  criterion: CriterionKey;
  foodIdsText: string;
}

const USDA_PAGE_SIZE = 20;

export function AdminPage() {
  const [dashboard, setDashboard] = useState<AdminDashboard | null>(null);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>([]);
  const [categories, setCategories] = useState<FoodCategory[]>([]);

  const [usdaQuery, setUsdaQuery] = useState('');
  const [usdaSearchResult, setUsdaSearchResult] = useState<UsdaSearchResponse | null>(null);
  const [usdaLoading, setUsdaLoading] = useState(false);
  const [selectedUsdaItem, setSelectedUsdaItem] = useState<UsdaSearchItem | null>(null);
  const [importNameSl, setImportNameSl] = useState('');
  const [importCategoryKey, setImportCategoryKey] = useState('fruit');
  const [importEmoji, setImportEmoji] = useState('');

  const [foodNameSl, setFoodNameSl] = useState('');
  const [foodCategoryKey, setFoodCategoryKey] = useState('fruit');
  const [calories, setCalories] = useState('52');
  const [protein, setProtein] = useState('0.3');
  const [fat, setFat] = useState('0.2');
  const [sugar, setSugar] = useState('10.4');
  const [fiber, setFiber] = useState('2.4');

  const [targetUserId, setTargetUserId] = useState('');
  const [banReason, setBanReason] = useState('');
  const [targetResultId, setTargetResultId] = useState('');

  const [challengeDate, setChallengeDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [challengeRounds, setChallengeRounds] = useState<RoundDraft[]>([
    { criterion: 'calories', foodIdsText: '1,2,3,4' },
    { criterion: 'protein', foodIdsText: '5,6,7,8' },
    { criterion: 'sugar', foodIdsText: '9,10,11,12' },
  ]);

  const loadOverview = useCallback(async () => {
    try {
      const [dash, logs, cats] = await Promise.all([
        adminService.getDashboard(),
        adminService.getAuditLog(20),
        adminService.getCategories(),
      ]);
      setDashboard(dash);
      setAuditLog(logs);
      setCategories(cats);
    } catch {
      // Handled by apiClient toast
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  function handleAdminApiError(error: unknown) {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      if (status === 503 || status === 502) {
        toast.error('Iskanje po USDA trenutno ni na voljo.');
        return;
      }
      if (status === 409) {
        toast.error('Živilo ali slovensko ime je že v katalogu.');
        return;
      }
    }
    toast.error(extractApiErrorMessage(error as Error));
  }

  async function runUsdaSearch(queryText: string, page: number) {
    const trimmed = queryText.trim();
    if (trimmed.length < 2) {
      toast.error('Vnesite vsaj 2 znaka za iskanje.');
      return;
    }
    setUsdaLoading(true);
    try {
      const data = await adminService.searchUsda(trimmed, page, USDA_PAGE_SIZE);
      setUsdaSearchResult(data);
    } catch (error) {
      handleAdminApiError(error);
    } finally {
      setUsdaLoading(false);
    }
  }

  async function handleUsdaSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setSelectedUsdaItem(null);
    await runUsdaSearch(usdaQuery, 1);
  }

  async function handleImportFood(e: FormEvent) {
    e.preventDefault();
    if (!selectedUsdaItem) return;
    try {
      await adminService.importFood({
        fdcId: selectedUsdaItem.fdcId,
        nameSl: importNameSl,
        categoryKey: importCategoryKey,
        ...(importEmoji.trim() ? { emoji: importEmoji.trim() } : {}),
      });
      toast.success('Živilo iz USDA je bilo uvoženo.');
      setSelectedUsdaItem(null);
      setImportNameSl('');
      setImportEmoji('');
      void loadOverview();
      if (usdaSearchResult) {
        await runUsdaSearch(usdaQuery, usdaSearchResult.page);
      }
    } catch (error) {
      handleAdminApiError(error);
    }
  }

  async function handleCreateFood(e: FormEvent) {
    e.preventDefault();
    try {
      await adminService.createFood({
        nameSl: foodNameSl,
        categoryKey: foodCategoryKey,
        calories: Number(calories),
        protein: Number(protein),
        fat: Number(fat),
        sugar: Number(sugar),
        fiber: Number(fiber),
      });
      toast.success('Živilo je bilo dodano.');
      setFoodNameSl('');
      void loadOverview();
    } catch {
      // Handled by apiClient
    }
  }

  async function handleUserBan(isBanned: boolean) {
    if (!targetUserId.trim()) return;
    try {
      await adminService.updateUserStatus(targetUserId.trim(), isBanned, banReason || undefined);
      toast.success(isBanned ? 'Uporabnik je blokiran.' : 'Uporabnik je odblokiran.');
      void loadOverview();
    } catch {
      // Handled by apiClient
    }
  }

  async function handleDeleteUser() {
    if (!targetUserId.trim()) return;
    try {
      await adminService.deleteUser(targetUserId.trim());
      toast.success('Uporabnik je bil izbrisan.');
      setTargetUserId('');
      void loadOverview();
    } catch {
      // Handled by apiClient
    }
  }

  async function handleDeleteResult(e: FormEvent) {
    e.preventDefault();
    if (!targetResultId.trim()) return;
    try {
      await adminService.deleteResult(targetResultId.trim());
      toast.success('Rezultat je bil odstranjen.');
      setTargetResultId('');
      void loadOverview();
    } catch {
      // Handled by apiClient
    }
  }

  async function handleSetDailyChallenge(e: FormEvent) {
    e.preventDefault();
    const parsedRounds = challengeRounds.map((round) => ({
      criterion: round.criterion,
      foodIds: round.foodIdsText
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0),
    }));

    if (parsedRounds.some((r) => r.foodIds.length < 3 || r.foodIds.length > 8)) {
      toast.error('Vsaka od 3 rund mora vsebovati 3 do 8 veljavnih ID-jev živil.');
      return;
    }

    try {
      await adminService.setDailyChallenge(challengeDate, parsedRounds);
      toast.success('Dnevni izziv je bil posodobljen.');
      void loadOverview();
    } catch {
      // Handled by apiClient
    }
  }

  function updateRoundDraft(index: number, patch: Partial<RoundDraft>) {
    setChallengeRounds((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900">Administracija</h1>
        <p className="mt-1 text-sm text-stone-600">
          Upravljanje živil, uporabnikov, rezultatov, dnevnega izziva in revizijskega dnevnika.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <p className="text-xs font-medium text-stone-500">Uporabniki</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-stone-900">
            {dashboard?.usersCount ?? '—'}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-stone-500">Živila</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-stone-900">
            {dashboard?.foodsCount ?? '—'}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-stone-500">Odigrane igre</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-stone-900">
            {dashboard?.gamesCount ?? '—'}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-stone-500">Zapisi dnevnika</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-stone-900">
            {dashboard?.auditLogCount ?? 0}
          </p>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card title="Iskanje in uvoz živila iz USDA" subtitle="GET /admin/usda/search · POST /admin/foods/import">
          <form onSubmit={handleUsdaSearchSubmit} className="flex items-end gap-2">
            <div className="flex-1">
              <Input
                label="Ime živila (v angleščini)"
                value={usdaQuery}
                onChange={(e) => setUsdaQuery(e.target.value)}
                placeholder="mango"
                minLength={2}
                maxLength={100}
                required
              />
            </div>
            <Button type="submit" disabled={usdaLoading}>
              {usdaLoading ? 'Iščem…' : 'Išči'}
            </Button>
          </form>

          {usdaSearchResult && (
            <div className="mt-4 space-y-3">
              {usdaSearchResult.items.length === 0 ? (
                <EmptyState title="Ni zadetkov" description="Poskusite z drugim angleškim izrazom." />
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-stone-200 text-stone-500">
                          <th className="py-2 pr-2 font-medium">Opis</th>
                          <th className="py-2 pr-2 font-medium">Tip</th>
                          <th className="py-2 pr-2 font-medium text-right">kcal</th>
                          <th className="py-2 pr-2 font-medium text-right">Belj.</th>
                          <th className="py-2 pr-2 font-medium text-right">Mašč.</th>
                          <th className="py-2 pr-2 font-medium text-right">Sladk.</th>
                          <th className="py-2 pr-2 font-medium text-right">Vlakn.</th>
                          <th className="py-2 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {usdaSearchResult.items.map((item) => (
                          <tr key={item.fdcId}>
                            <td className="py-2 pr-2 font-medium text-stone-800">{item.description}</td>
                            <td className="py-2 pr-2 text-stone-500">{item.dataType}</td>
                            <td className="py-2 pr-2 text-right font-mono">{item.values.calories ?? '—'}</td>
                            <td className="py-2 pr-2 text-right font-mono">{item.values.protein ?? '—'}</td>
                            <td className="py-2 pr-2 text-right font-mono">{item.values.fat ?? '—'}</td>
                            <td className="py-2 pr-2 text-right font-mono">{item.values.sugar ?? '—'}</td>
                            <td className="py-2 pr-2 text-right font-mono">{item.values.fiber ?? '—'}</td>
                            <td className="py-2">
                              {item.catalogFood ? (
                                <span className="inline-block rounded bg-emerald-50 px-2 py-0.5 text-emerald-700">
                                  Že v katalogu: {item.catalogFood.nameSl}
                                </span>
                              ) : item.missing.length > 0 ? (
                                <span className="inline-block rounded bg-amber-50 px-2 py-0.5 text-amber-700">
                                  Manjka: {item.missing.map((k) => getCriterionInfo(k).label).join(', ')}
                                </span>
                              ) : (
                                <Button
                                  type="button"
                                  variant="secondary"
                                  onClick={() => {
                                    setSelectedUsdaItem(item);
                                    setImportNameSl('');
                                    setImportEmoji('');
                                  }}
                                >
                                  Izberi
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex items-center justify-between text-xs text-stone-600">
                    <span>
                      Stran {usdaSearchResult.page} od{' '}
                      {Math.max(1, Math.ceil(usdaSearchResult.totalHits / USDA_PAGE_SIZE))} ({usdaSearchResult.totalHits}{' '}
                      zadetkov)
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={usdaLoading || usdaSearchResult.page <= 1}
                        onClick={() => void runUsdaSearch(usdaQuery, usdaSearchResult.page - 1)}
                      >
                        Prejšnja stran
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={
                          usdaLoading ||
                          usdaSearchResult.page * USDA_PAGE_SIZE >= usdaSearchResult.totalHits
                        }
                        onClick={() => void runUsdaSearch(usdaQuery, usdaSearchResult.page + 1)}
                      >
                        Naslednja stran
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {selectedUsdaItem && (
            <form onSubmit={handleImportFood} className="mt-4 space-y-3 border-t border-stone-200 pt-4">
              <p className="text-xs font-medium text-stone-700">
                Uvoz izbranega živila: <span className="font-semibold">{selectedUsdaItem.description}</span>
              </p>
              <Input label="USDA FDC ID" value={String(selectedUsdaItem.fdcId)} readOnly disabled />
              <Input
                label="Slovensko ime"
                value={importNameSl}
                onChange={(e) => setImportNameSl(e.target.value)}
                placeholder="Mango"
                required
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="block text-sm font-medium text-stone-700">Kategorija</span>
                  <select
                    value={importCategoryKey}
                    onChange={(e) => setImportCategoryKey(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-emerald-600 focus:outline-none"
                    required
                  >
                    {categories.length === 0 ? (
                      <option value="fruit">Sadje</option>
                    ) : (
                      categories.map((cat) => (
                        <option key={cat.key} value={cat.key}>
                          {cat.nameSl}
                        </option>
                      ))
                    )}
                  </select>
                </label>
                <Input
                  label="Emoji (neobvezno)"
                  value={importEmoji}
                  onChange={(e) => setImportEmoji(e.target.value)}
                  placeholder="🥭"
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit">Uvozi živilo</Button>
                <Button type="button" variant="secondary" onClick={() => setSelectedUsdaItem(null)}>
                  Prekliči
                </Button>
              </div>
            </form>
          )}
        </Card>

        <Card title="Ročno dodajanje živila" subtitle="POST /admin/foods">
          <form onSubmit={handleCreateFood} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Slovensko ime"
                value={foodNameSl}
                onChange={(e) => setFoodNameSl(e.target.value)}
                placeholder="Jabolko"
                required
              />
              <label className="block space-y-1">
                <span className="block text-sm font-medium text-stone-700">Kategorija</span>
                <select
                  value={foodCategoryKey}
                  onChange={(e) => setFoodCategoryKey(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-emerald-600 focus:outline-none"
                  required
                >
                  {categories.length === 0 ? (
                    <option value="fruit">Sadje</option>
                  ) : (
                    categories.map((cat) => (
                      <option key={cat.key} value={cat.key}>
                        {cat.nameSl}
                      </option>
                    ))
                  )}
                </select>
              </label>
            </div>
            <div className="grid grid-cols-5 gap-2">
              <Input label="kcal" type="number" step="0.1" value={calories} onChange={(e) => setCalories(e.target.value)} required />
              <Input label="Belj." type="number" step="0.1" value={protein} onChange={(e) => setProtein(e.target.value)} required />
              <Input label="Mašč." type="number" step="0.1" value={fat} onChange={(e) => setFat(e.target.value)} required />
              <Input label="Slad." type="number" step="0.1" value={sugar} onChange={(e) => setSugar(e.target.value)} required />
              <Input label="Vlak." type="number" step="0.1" value={fiber} onChange={(e) => setFiber(e.target.value)} required />
            </div>
            <Button type="submit">Dodaj živilo</Button>
          </form>
        </Card>

        <Card title="Upravljanje uporabnika" subtitle="PUT /admin/users/{id}/status · DELETE /admin/users/{id}">
          <div className="space-y-3">
            <Input
              label="ID uporabnika (UUID)"
              value={targetUserId}
              onChange={(e) => setTargetUserId(e.target.value)}
              placeholder="00000000-0000-4000-8000-000000000001"
            />
            <Input
              label="Razlog (neobvezno)"
              value={banReason}
              onChange={(e) => setBanReason(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" onClick={() => handleUserBan(true)}>
                Blokiraj
              </Button>
              <Button type="button" variant="secondary" onClick={() => handleUserBan(false)}>
                Odblokiraj
              </Button>
              <Button type="button" variant="danger" onClick={handleDeleteUser}>
                Izbriši uporabnika
              </Button>
            </div>
          </div>
        </Card>

        <Card title="Dnevni izziv (3 runde) in rezultati" subtitle="PUT /admin/daily-challenge/{date} · DELETE /admin/results/{id}">
          <div className="space-y-5">
            <form onSubmit={handleSetDailyChallenge} className="space-y-3">
              <Input
                label="Datum"
                type="date"
                value={challengeDate}
                onChange={(e) => setChallengeDate(e.target.value)}
                required
              />
              {challengeRounds.map((round, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="block text-xs font-medium text-stone-600">
                      Runda {idx + 1} — kriterij
                    </span>
                    <select
                      value={round.criterion}
                      onChange={(e) =>
                        updateRoundDraft(idx, { criterion: e.target.value as CriterionKey })
                      }
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-900 focus:outline-none"
                    >
                      {CRITERIA.map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Input
                    label={`Runda ${idx + 1} — ID-ji živil`}
                    value={round.foodIdsText}
                    onChange={(e) => updateRoundDraft(idx, { foodIdsText: e.target.value })}
                    required
                  />
                </div>
              ))}
              <Button type="submit">Nastavi dnevni izziv</Button>
            </form>

            <form onSubmit={handleDeleteResult} className="flex items-end gap-2 border-t border-stone-100 pt-4">
              <div className="flex-1">
                <Input
                  label="ID spornega rezultata"
                  value={targetResultId}
                  onChange={(e) => setTargetResultId(e.target.value)}
                  placeholder="UUID rezultata"
                />
              </div>
              <Button type="submit" variant="danger">
                Izbriši rezultat
              </Button>
            </form>
          </div>
        </Card>
      </div>

      <Card title="Revizijski dnevnik" subtitle="GET /admin/audit-log">
        {auditLog.length === 0 ? (
          <EmptyState
            title="Dnevnik je prazen"
            description="Ko boste izvedli administratorsko akcijo, se bo zabeležila tukaj."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-xs font-medium text-stone-500">
                  <th className="py-2 pr-4">Akcija</th>
                  <th className="py-2 pr-4">Ciljna storitev</th>
                  <th className="py-2 pr-4">Ciljni ID</th>
                  <th className="py-2 pr-4">Admin</th>
                  <th className="py-2 text-right">Čas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {auditLog.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 pr-4 font-mono text-xs font-semibold text-stone-900">
                      {entry.action}
                    </td>
                    <td className="py-2.5 pr-4 text-stone-700">{entry.targetService}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-stone-500">
                      {entry.targetId ?? '—'}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-stone-500">{entry.adminId}</td>
                    <td className="py-2.5 text-right text-stone-500">
                      {formatDateTimeSl(entry.createdAt)}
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
