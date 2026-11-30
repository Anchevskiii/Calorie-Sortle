import { FormEvent, useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/reusable/Button';
import { Card } from '@/components/reusable/Card';
import { EmptyState } from '@/components/reusable/EmptyState';
import { Input } from '@/components/reusable/Input';
import { adminService } from '@/services/adminService';
import { AdminDashboard, AuditLogEntry, CRITERIA, CriterionKey } from '@/types/domain';

export function AdminPage() {
  const [dashboard, setDashboard] = useState<AdminDashboard | null>(null);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>([]);

  const [importQuery, setImportQuery] = useState('apple');
  const [importLimit, setImportLimit] = useState('25');

  const [foodName, setFoodName] = useState('');
  const [foodNameSl, setFoodNameSl] = useState('');
  const [foodCategory, setFoodCategory] = useState('Sadje');
  const [calories, setCalories] = useState('52');
  const [protein, setProtein] = useState('0.3');
  const [fiber, setFiber] = useState('2.4');
  const [sugar, setSugar] = useState('10.4');
  const [water, setWater] = useState('85.6');

  const [targetUserId, setTargetUserId] = useState('');
  const [banReason, setBanReason] = useState('');
  const [targetResultId, setTargetResultId] = useState('');

  const [challengeDate, setChallengeDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [challengeCriterion, setChallengeCriterion] = useState<CriterionKey>('protein');
  const [challengeFoodIds, setChallengeFoodIds] = useState('1,2,3,4');

  const loadOverview = useCallback(async () => {
    try {
      const [dash, logs] = await Promise.all([
        adminService.getDashboard(),
        adminService.getAuditLog(20),
      ]);
      setDashboard(dash);
      setAuditLog(logs);
    } catch {
      // Handled by apiClient toast
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  async function handleImportFoods(e: FormEvent) {
    e.preventDefault();
    try {
      await adminService.importFoods({ query: importQuery, limit: Number(importLimit) });
      toast.success('Uvoz živil iz USDA je bil sprožen.');
      void loadOverview();
    } catch {
      // Handled by apiClient
    }
  }

  async function handleCreateFood(e: FormEvent) {
    e.preventDefault();
    try {
      await adminService.createFood({
        name: foodName,
        nameSl: foodNameSl,
        category: foodCategory,
        calories: Number(calories),
        protein: Number(protein),
        fiber: Number(fiber),
        sugar: Number(sugar),
        water: Number(water),
      });
      toast.success('Živilo je bilo dodano.');
      setFoodName('');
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
    const ids = challengeFoodIds
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0);
    if (ids.length < 4) {
      toast.error('Vnesite vsaj 4 veljavne ID-je živil, ločene z vejico.');
      return;
    }
    try {
      await adminService.setDailyChallenge(challengeDate, [
        { criterion: challengeCriterion, foodIds: ids },
      ]);
      toast.success('Dnevni izziv je bil posodobljen.');
      void loadOverview();
    } catch {
      // Handled by apiClient
    }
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
        <Card title="Uvoz živil iz USDA" subtitle="POST /admin/foods/import">
          <form onSubmit={handleImportFoods} className="space-y-3">
            <Input
              label="Iskalni niz"
              value={importQuery}
              onChange={(e) => setImportQuery(e.target.value)}
              required
            />
            <Input
              label="Omejitev števila"
              type="number"
              min={1}
              max={100}
              value={importLimit}
              onChange={(e) => setImportLimit(e.target.value)}
              required
            />
            <Button type="submit">Sproži uvoz</Button>
          </form>
        </Card>

        <Card title="Ročno dodajanje živila" subtitle="POST /admin/foods">
          <form onSubmit={handleCreateFood} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Angleško ime"
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                required
              />
              <Input
                label="Slovensko ime"
                value={foodNameSl}
                onChange={(e) => setFoodNameSl(e.target.value)}
                required
              />
            </div>
            <Input
              label="Kategorija"
              value={foodCategory}
              onChange={(e) => setFoodCategory(e.target.value)}
              required
            />
            <div className="grid grid-cols-5 gap-2">
              <Input label="kcal" type="number" step="0.1" value={calories} onChange={(e) => setCalories(e.target.value)} required />
              <Input label="Belj." type="number" step="0.1" value={protein} onChange={(e) => setProtein(e.target.value)} required />
              <Input label="Vlak." type="number" step="0.1" value={fiber} onChange={(e) => setFiber(e.target.value)} required />
              <Input label="Slad." type="number" step="0.1" value={sugar} onChange={(e) => setSugar(e.target.value)} required />
              <Input label="Voda" type="number" step="0.1" value={water} onChange={(e) => setWater(e.target.value)} required />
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

        <Card title="Dnevni izziv in rezultati" subtitle="PUT /admin/daily-challenge/{date} · DELETE /admin/results/{id}">
          <div className="space-y-5">
            <form onSubmit={handleSetDailyChallenge} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Datum"
                  type="date"
                  value={challengeDate}
                  onChange={(e) => setChallengeDate(e.target.value)}
                  required
                />
                <label className="block space-y-1.5">
                  <span className="block text-sm font-medium text-stone-700">Kriterij</span>
                  <select
                    value={challengeCriterion}
                    onChange={(e) => setChallengeCriterion(e.target.value as CriterionKey)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-900 focus:outline-none"
                  >
                    {CRITERIA.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <Input
                label="ID-ji živil (ločeni z vejico)"
                value={challengeFoodIds}
                onChange={(e) => setChallengeFoodIds(e.target.value)}
                required
              />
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
                      {new Date(entry.createdAt).toLocaleString('sl-SI')}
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
