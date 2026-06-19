import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import { useLanguage } from '@/hooks/useLanguage';
import { toast } from 'sonner';

export function LoginPage() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const { language, changeLanguage } = useLanguage();
  
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) return;
    
    setIsSubmitting(true);
    try {
      await login({ username, password });
      toast.success(t('auth.loginSuccess'));
    } catch (error) {
      toast.error(t('auth.loginError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md bg-card border border-border shadow-lg rounded-xl overflow-hidden animate-fade-in">
      <div className="bg-primary px-6 py-8 text-center">
        <h1 className="text-2xl font-bold text-primary-foreground">{t('app.name')}</h1>
        <p className="text-primary-foreground/80 mt-2 text-sm">{t('app.tagline')}</p>
      </div>
      
      <div className="p-6">
        <div className="flex justify-center mb-6">
          <div className="inline-flex bg-muted rounded-md p-1">
            <button
              type="button"
              onClick={() => changeLanguage('en')}
              className={`px-4 py-1.5 text-sm font-medium rounded transition-colors ${
                language === 'en' ? 'bg-white shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t('auth.english')}
            </button>
            <button
              type="button"
              onClick={() => changeLanguage('gu')}
              className={`px-4 py-1.5 text-sm font-medium rounded transition-colors ${
                language === 'gu' ? 'bg-white shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t('auth.gujarati')}
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1" htmlFor="username">
              {t('auth.username')}
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
              required
            />
          </div>
          
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-foreground" htmlFor="password">
                {t('auth.password')}
              </label>
            </div>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
              required
            />
          </div>
          
          <div className="flex items-center">
            <input
              id="remember"
              type="checkbox"
              className="h-4 w-4 text-primary focus:ring-primary border-input rounded"
            />
            <label htmlFor="remember" className="ml-2 block text-sm text-muted-foreground">
              {t('auth.rememberMe')}
            </label>
          </div>
          
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-primary-foreground bg-primary hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isSubmitting ? t('auth.signingIn') : t('auth.login')}
          </button>
        </form>
      </div>
    </div>
  );
}
