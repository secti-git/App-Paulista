import { useEffect, useState } from 'react';
import { getOfficialNews } from '../services/officialNews';

export default function useOfficialNews() {
  const [state, setState] = useState({ news: [], loading: true, error: null });

  useEffect(() => {
    let active = true;
    getOfficialNews()
      .then((news) => active && setState({ news, loading: false, error: null }))
      .catch((error) => active && setState({ news: [], loading: false, error: error.message }));
    return () => { active = false; };
  }, []);

  return state;
}
