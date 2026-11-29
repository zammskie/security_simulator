"use client";

import { useMemo, useState } from "react";

export function useFilterState<TItem, TFilter extends string>(
  items: TItem[],
  initialFilter: TFilter,
  predicate: (item: TItem, filter: TFilter, query: string) => boolean,
) {
  const [filter, setFilter] = useState<TFilter>(initialFilter);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return items.filter((item) => predicate(item, filter, normalized));
  }, [items, filter, query, predicate]);

  return {
    filter,
    setFilter,
    query,
    setQuery,
    filtered,
  };
}
