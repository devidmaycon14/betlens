'use client';

import { useCallback, useEffect, useState } from 'react';

export const SELECTED_DATE_KEY = 'betlens:shell:selected-date';
export const SELECTED_DATE_EVENT = 'betlens:date-change';

export function readSelectedDate() {
  if (typeof window === 'undefined') return 'today';
  const raw = window.localStorage.getItem(SELECTED_DATE_KEY);
  if (!raw) return 'today';

  try {
    const parsed = JSON.parse(raw);
    return normalizeSelectedDate(typeof parsed === 'string' ? parsed : 'today');
  } catch {
    return normalizeSelectedDate(raw);
  }
}

function todayKey() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function normalizeSelectedDate(value: string) {
  return value === todayKey() ? 'today' : value || 'today';
}

export function useSelectedDate() {
  const [selectedDate, setSelectedDateState] = useState('today');

  const setSelectedDate = useCallback((nextDate: string) => {
    const value = nextDate || 'today';
    setSelectedDateState(value);

    try {
      window.localStorage.setItem(SELECTED_DATE_KEY, value);
    } catch {
      // Mantem a troca de data funcionando mesmo se o navegador bloquear localStorage.
    }

    window.dispatchEvent(new CustomEvent(SELECTED_DATE_EVENT, { detail: value }));
  }, []);

  useEffect(() => {
    setSelectedDateState(readSelectedDate());

    const syncFromStorage = () => {
      setSelectedDateState(readSelectedDate());
    };

    const syncFromEvent = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      setSelectedDateState(detail || readSelectedDate());
    };

    window.addEventListener('storage', syncFromStorage);
    window.addEventListener(SELECTED_DATE_EVENT, syncFromEvent);

    return () => {
      window.removeEventListener('storage', syncFromStorage);
      window.removeEventListener(SELECTED_DATE_EVENT, syncFromEvent);
    };
  }, []);

  return [selectedDate, setSelectedDate] as const;
}
