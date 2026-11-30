import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/reusable/Button';
import { Card } from '@/components/reusable/Card';
import { Input } from '@/components/reusable/Input';
import { useAuth } from '@/context/AuthContext';

export function LoginPage() {
  const { login, isLoading, isAuthConfigured } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      await login({ email, password });
      navigate('/');
    } catch {
      // Error toast handled in AuthContext
    }
  }

  return (
    <div className="mx-auto max-w-sm py-8">
      <Card title="Prijava" subtitle="Vstopite s svojim računom Supabase.">
        {!isAuthConfigured && (
          <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Supabase Auth še ni konfiguriran. Nastavite <code>VITE_SUPABASE_URL</code> in{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> v lokalni datoteki <code>.env</code>.
          </p>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="E-pošta"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ana@primer.si"
          />
          <Input
            label="Geslo"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
          <Button type="submit" isLoading={isLoading} disabled={!isAuthConfigured} className="w-full">
            Prijava
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-stone-500">
          Še nimate računa?{' '}
          <Link to="/register" className="font-medium text-stone-900 underline underline-offset-4">
            Registracija
          </Link>
        </p>
      </Card>
    </div>
  );
}
