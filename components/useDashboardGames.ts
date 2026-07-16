'use client';

import { useEffect, useState } from 'react';
import type { Game } from '@/app/data/games';
import { useSelectedDate } from '@/components/useSelectedDate';

export type DashboardGame = Omit<Game, 'status'> & {
  status?: 'PRE' | 'LIVE' | 'FT';
  rawStatus?: string;
  over15Odd?: string;
  over25Odd?: string;
  bttsOdd?: string;
};

type DashboardResponse = {
  games?: DashboardGame[];
};

function normalizeGame(game: DashboardGame): DashboardGame {
  const rawStatus = String(game.status || 'PRE').toUpperCase();
  return {
    ...game,
    status: rawStatus === 'LIVE' ? 'LIVE' : rawStatus === 'FT' ? 'FT' : 'PRE',
    rawStatus,
    insights: Array.isArray(game.insights) ? game.insights : [],
    statGroups: Array.isArray(game.statGroups) ? game.statGroups : [],
  };
}

export function useDashboardGames() {
  const [selectedDate] = useSelectedDate();
  const [games, setGames] = useState<DashboardGame[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);

    fetch('/api/dashboard?date=' + encodeURIComponent(selectedDate), { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data: DashboardResponse) => {
        if (active) setGames(Array.isArray(data.games) ? data.games.map(normalizeGame) : []);
      })
      .catch(() => {
        if (active) setGames([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedDate]);

  return { games, loading, selectedDate };
}
