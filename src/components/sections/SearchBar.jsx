import { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import useServiceSearch from '../../hooks/useServiceSearch';
import { trackServiceAccess } from '../../services/serviceAccess';

export default function SearchBar() {
  const { query, setQuery, results } = useServiceSearch();
  const listboxId = useId();
  const searchHintId = useId();
  const inputRef = useRef(null);
  const containerRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const canSearch = query.trim().length >= 2;

  useEffect(() => {
    const closeOutside = (event) => {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, []);

  useEffect(() => {
    setIsOpen(canSearch);
    setActiveIndex(-1);
  }, [canSearch, query]);

  useEffect(() => {
    if (activeIndex >= 0) document.getElementById(`${listboxId}-option-${results[activeIndex]?.id}`)?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, listboxId, results]);

  const openResult = (result) => {
    if (!result) return;
    trackServiceAccess(result.id);
    if (result.urlExterna) window.open(result.url, '_blank', 'noopener,noreferrer');
    else window.location.href = result.url;
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    openResult(results[activeIndex] ?? results[0]);
  };

  const handleKeyDown = (event) => {
    if (!isOpen || !results.length) {
      if (event.key === 'Escape') setIsOpen(false);
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % results.length);
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => (current <= 0 ? results.length - 1 : current - 1));
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <div id="busca" className="command-search" ref={containerRef} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
    }}>
      <form className="command-field" role="search" onSubmit={handleSubmit}>
        <Search className="search-leading-icon" aria-hidden="true" />
        <label className="sr-only" htmlFor="main-search">Busque um serviço público</label>
        <input
          ref={inputRef}
          id="main-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => canSearch && setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder="Digite o serviço ou assunto"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-controls={isOpen ? listboxId : undefined}
          aria-describedby={searchHintId}
          aria-expanded={isOpen}
          aria-activedescendant={activeIndex >= 0 ? `${listboxId}-option-${results[activeIndex]?.id}` : undefined}
        />
        {query && (
          <button
            className="clear-search"
            type="button"
            onClick={() => {
              setQuery('');
              requestAnimationFrame(() => inputRef.current?.focus());
            }}
            aria-label="Limpar busca"
          >
            <X aria-hidden="true" />
          </button>
        )}
        <button type="submit"><Search aria-hidden="true" /> Buscar</button>
      </form>
      <span className="sr-only" id={searchHintId}>
        Digite pelo menos dois caracteres. Use as setas para percorrer os resultados e Enter para abrir.
      </span>
      <span className="sr-only" aria-live="polite">
        {isOpen ? `${results.length} ${results.length === 1 ? 'resultado encontrado' : 'resultados encontrados'}` : ''}
      </span>
      {isOpen && (
        <div className="search-results" id={listboxId} role="listbox" aria-label="Resultados da busca">
          {results.length ? results.map((result, index) => {
            const Icon = result.icon;
            return (
              <a
                id={`${listboxId}-option-${result.id}`}
                href={result.url}
                key={result.id}
                className={activeIndex === index ? 'active' : ''}
                role="option"
                aria-selected={activeIndex === index}
                target={result.urlExterna ? '_blank' : undefined}
                rel={result.urlExterna ? 'noopener noreferrer' : undefined}
                onPointerMove={() => setActiveIndex(index)}
                onClick={() => trackServiceAccess(result.id)}
                onAuxClick={(event) => { if (event.button === 1) trackServiceAccess(result.id); }}
              >
                <span className="result-icon"><Icon aria-hidden="true" /></span>
                <span><b>{result.name}</b><small>{[(result.categories || [result.category]).join(' · '), result.description].filter(Boolean).join(' · ')}</small></span>
                <ArrowUpRight aria-hidden="true" />
                {result.urlExterna && <span className="sr-only">Abre em nova janela</span>}
              </a>
            );
          }) : <p>Nenhum serviço encontrado. Tente outro termo.</p>}
        </div>
      )}
    </div>
  );
}
