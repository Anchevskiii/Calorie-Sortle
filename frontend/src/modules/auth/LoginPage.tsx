import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/context/AuthContext';

export function LoginPage() {
  const { login, loginWithGoogle, isLoading, isAuthConfigured } = useAuth();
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

  async function handleGoogleLogin() {
    try {
      await loginWithGoogle();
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

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-stone-200" />
          <span className="text-xs text-stone-400">ali</span>
          <div className="h-px flex-1 bg-stone-200" />
        </div>

        <Button
          type="button"
          variant="secondary"
          disabled={!isAuthConfigured || isLoading}
          onClick={handleGoogleLogin}
          className="w-full"
        >
          Prijava z Google
        </Button>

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
