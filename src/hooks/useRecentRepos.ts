'use client';

import { useCallback, useEffect, useState } from 'react';

export interface RecentRepoItem {
  url: string;
  fullName: string;
  platform: 'github' | 'gitlab';
}

const STORAGE_RECENT_KEY = 'repopost_recent_repos_v1';

export function useRecentRepos() {
  const [recentRepos, setRecentRepos] = useState<RecentRepoItem[]>([]);

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_RECENT_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as unknown;
          if (Array.isArray(parsed)) {
            setRecentRepos(parsed as RecentRepoItem[]);
          }
        }
      } catch {
        // fallback seguro
      }
    });
  }, []);

  const addRecentRepo = useCallback((repo: RecentRepoItem) => {
    setRecentRepos((prev) => {
      const next = [repo, ...prev.filter((item) => item.url !== repo.url)].slice(0, 5);
      try {
        window.localStorage.setItem(STORAGE_RECENT_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  return { recentRepos, addRecentRepo };
}
