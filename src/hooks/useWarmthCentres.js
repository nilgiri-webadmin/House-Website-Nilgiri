import { useCallback, useEffect, useState } from 'react';
import client from '../api/client';

// One request shared by the overview and city pages, reused for 5 minutes
// so moving between pages doesn't fetch it again.
const MAX_AGE_MS = 5 * 60 * 1000;
let cached = null;
let inflight = null;

function freshData() {
  return cached && Date.now() - cached.at < MAX_AGE_MS ? cached.data : null;
}

function load() {
  if (!inflight) {
    inflight = client
      .get('/warmth/centres', { timeout: 20000 })
      .then((res) => {
        const body = res.data || {};
        const data = { centres: Array.isArray(body.centres) ? body.centres : [] };
        cached = { data, at: Date.now() };
        return data;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export function useWarmthCentres() {
  const [state, setState] = useState(() => {
    const data = freshData();
    return data ? { status: 'ready', data } : { status: 'loading', data: null };
  });
  const loading = state.status === 'loading';

  useEffect(() => {
    if (!loading) return undefined;
    let alive = true;
    load().then(
      (data) => alive && setState({ status: 'ready', data }),
      (error) => {
        console.error('Failed to load Project Warmth centres:', error);
        if (alive) setState({ status: 'error', data: null });
      }
    );
    return () => {
      alive = false;
    };
  }, [loading]);

  const retry = useCallback(() => setState({ status: 'loading', data: null }), []);

  return {
    status: state.status,
    centres: state.data?.centres || [],
    retry,
  };
}
