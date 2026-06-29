import { useEffect, useState } from 'react';

// A 1 Hz ticker. Returns Date.now() in ms, updated every second. Drives the live countdown
// and the "now" line on the resource board.
export function useWallClock(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
