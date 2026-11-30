import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/reusable/Button';
import { Card } from '@/components/reusable/Card';
import { Input } from '@/components/reusable/Input';
import { useAuth } from '@/context/AuthContext';

export function RegisterPage() {
  const { register, isLoading, isAuthConfigured } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      await register({ username, email, password });
      toast.success('Registracija uspešna. Preverite e-pošto ali se prijavite.');
      navigate('/login');
    } catch {
      // Error toast handled in AuthContext
    }
  }

  return (
    <div className="mx-auto max-w-sm py-8">
      <Card title="Registracija" subtitle="Ustvarite nov račun igralca.">
        {!isAuthConfigured && (
          <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Supabase Auth še ni konfiguriran. Nastavite <code>VITE_SUPABASE_URL</code> in{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> v lokalni datoteki <code>.env</code>.
          </p>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Uporabniško ime"
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="ana"
          />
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
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Najmanj 6 znakov"
          />
          <Button type="submit" isLoading={isLoading} disabled={!isAuthConfigured} className="w-full">
            Ustvari račun
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-stone-500">
          Že imate račun?{' '}
          <Link to="/login" className="font-medium text-stone-900 underline underline-offset-4">
            Prijava
          </Link>
        </p>
      </Card>
    </div>
  );
}
