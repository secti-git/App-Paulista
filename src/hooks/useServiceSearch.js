import { useMemo, useState } from 'react';
import { useContent } from '../content/ContentContext';

const normalize = (value) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function useServiceSearch() {
  const { services } = useContent();
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    if (query.trim().length < 2) return [];
    const normalizedQuery = normalize(query.trim());
    return services
      .filter((service) => service.url && service.url !== '#')
      .filter((service) => normalize([
        service.name,
        service.description,
        service.category,
        service.department,
        ...(service.categories || []),
        service.keywords,
      ].join(' ')).includes(normalizedQuery));
  }, [query, services]);

  return { query, setQuery, results };
}
