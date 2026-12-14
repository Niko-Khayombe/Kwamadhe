import { useState, useEffect, useRef } from 'react';
import { Search } from 'lucide-react';

interface SearchBarProps {
  placeholder?: string;
  onSearch: (value: string) => void;
  debounceMs?: number;
}

export default function SearchBar({ placeholder = 'Search…', onSearch, debounceMs = 350 }: SearchBarProps) {
  const [value, setValue] = useState('');
  const hasInteracted = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    // Do not fire an empty search on mount. The previous behaviour caused the
    // homepage hero search to navigate away before the visitor could use it.
    if (!hasInteracted.current) return;
    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => onSearch(value.trim()), debounceMs);
    return () => clearTimeout(timeoutRef.current);
  }, [value, onSearch, debounceMs]);

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
      <input
        type="search"
        value={value}
        onChange={(e) => { hasInteracted.current = true; setValue(e.target.value); }}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full rounded-full border border-neutral-300 bg-white py-2.5 pl-10 pr-4 text-sm focus:border-primary-500 focus:outline-none"
      />
    </div>
  );
}
