import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { serviceIcons } from '../data';
import { api } from '../services/api';

const ContentContext = createContext(null);
const hydrate = (content) => ({ ...content, departments: content.departments || [], services: content.services.map((item) => ({ ...item, name: item.id === 'simplificadas-paulista' ? 'Simplificada' : item.name, icon: serviceIcons[item.iconName] || serviceIcons.Building2 })) });

export function ContentProvider({ children }) {
  const [content, setContent] = useState({ services: [], categories: [], departments: [], hero: {}, news: [], highlights: [] });
  const [officialNews, setOfficialNews] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    const newsRequest = api('/api/news').then((news) => {
      if (Array.isArray(news)) setOfficialNews(news);
    }).catch(() => {});
    const updated = await api('/api/content');
    setContent(hydrate(updated));
    setError('');
    setLoading(false);
    await newsRequest;
  }, []);

  useEffect(() => {
    refresh().catch(() => { setError('Não foi possível carregar os conteúdos. Tente novamente.'); setLoading(false); });
    const update = () => { if (!document.hidden) refresh().catch(() => {}); };
    window.addEventListener('focus', update);
    document.addEventListener('visibilitychange', update);
    const timer = window.setInterval(update, 60_000);
    return () => {
      window.removeEventListener('focus', update);
      document.removeEventListener('visibilitychange', update);
      window.clearInterval(timer);
    };
  }, [refresh]);

  return <ContentContext.Provider value={{ ...content, news: officialNews || content.news, loading, error, refresh }}>{children}</ContentContext.Provider>;
}

export function useContent() { return useContext(ContentContext); }
