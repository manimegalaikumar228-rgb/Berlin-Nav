import { Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { FILTERABLE_PRODUCTS, PRODUCT_META } from '../constants/transit';
import { searchStops } from '../services/vbbApi';
import type { TransitProduct, VbbStop } from '../types/transit';

interface RadarControlsProps {
  activeProducts: Set<TransitProduct>;
  onToggleProduct: (product: TransitProduct) => void;
  onResetProducts: () => void;
  productCounts: Record<string, number>;
  onSelectStop: (stop: VbbStop) => void;
}

export function RadarControls({
  activeProducts,
  onToggleProduct,
  onResetProducts,
  productCounts,
  onSelectStop,
}: RadarControlsProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<VbbStop[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearchError(null);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      try {
        const stops = await searchStops(trimmed, controller.signal);
        if (!controller.signal.aborted) {
          setResults(stops);
          setIsOpen(true);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setSearchError('Search unavailable');
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 260);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const allSelected = activeProducts.size === FILTERABLE_PRODUCTS.length;

  return (
    <div className="pointer-events-none absolute top-3 left-3 right-3 z-10 flex flex-col gap-2 max-w-2xl">
      {/* Stop Search Input */}
      <div ref={containerRef} className="pointer-events-auto relative w-full sm:w-80">
        <div className="relative flex items-center">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => {
              if (results.length > 0) setIsOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setIsOpen(false);
              }
            }}
            placeholder="Search Berlin & VBB stops..."
            aria-label="Search VBB transit stops"
            className="w-full h-10 pl-9 pr-8 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setResults([]);
                setIsOpen(false);
              }}
              aria-label="Clear search"
              className="absolute right-2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {isOpen && query.trim().length >= 2 && (
          <div className="mt-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/98 dark:bg-slate-900/98 backdrop-blur-md shadow-lg overflow-hidden max-h-72 overflow-y-auto">
            {isSearching && (
              <div className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                Searching stops...
              </div>
            )}
            {!isSearching && searchError && (
              <div className="px-3 py-2.5 text-xs text-rose-600 dark:text-rose-400">
                {searchError}
              </div>
            )}
            {!isSearching && !searchError && results.length === 0 && (
              <div className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                No matching VBB stops found.
              </div>
            )}
            {!isSearching &&
              results.map((stop) => {
                const modes: string[] = [];
                if (stop.products?.suburban) modes.push('S');
                if (stop.products?.subway) modes.push('U');
                if (stop.products?.tram) modes.push('Tram');
                if (stop.products?.bus) modes.push('Bus');
                if (stop.products?.regional) modes.push('RE');
                if (stop.products?.ferry) modes.push('Ferry');

                return (
                  <button
                    key={stop.id}
                    type="button"
                    onClick={() => {
                      onSelectStop(stop);
                      setIsOpen(false);
                      setQuery(stop.name);
                    }}
                    className="w-full text-left px-3 py-2.5 hover:bg-slate-100 dark:hover:bg-slate-800/80 border-b last:border-b-0 border-slate-100 dark:border-slate-800/70 transition-colors flex items-center justify-between gap-3"
                  >
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {stop.name}
                    </span>
                    {modes.length > 0 && (
                      <span className="text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0">
                        {modes.join(' · ')}
                      </span>
                    )}
                  </button>
                );
              })}
          </div>
        )}
      </div>

      {/* Product Filter Controls */}
      <div
        role="group"
        aria-label="Filter transit lines by mode"
        className="pointer-events-auto flex flex-wrap items-center gap-1.5"
      >
        <button
          type="button"
          onClick={onResetProducts}
          className={`px-2.5 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors duration-150 ${
            allSelected
              ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-950 dark:border-slate-100'
              : 'bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          All Modes
        </button>

        {FILTERABLE_PRODUCTS.map((productKey) => {
          const meta = PRODUCT_META[productKey];
          const isActive = activeProducts.has(productKey);
          const count = productCounts[productKey] ?? 0;

          return (
            <button
              key={productKey}
              type="button"
              onClick={() => onToggleProduct(productKey)}
              aria-pressed={isActive}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors duration-150 ${
                isActive
                  ? 'bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-slate-100 border-slate-300 dark:border-slate-700 shadow-xs'
                  : 'bg-white/70 dark:bg-slate-950/70 text-slate-400 dark:text-slate-500 border-slate-200/70 dark:border-slate-800/70 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{
                  backgroundColor: isActive ? meta.color : 'currentColor',
                  opacity: isActive ? 1 : 0.4,
                }}
                aria-hidden="true"
              />
              <span>{meta.label}</span>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
