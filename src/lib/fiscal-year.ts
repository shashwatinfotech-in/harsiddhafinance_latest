import { create } from "zustand";
import { fiscalYearOf, isoToday } from "./finance";

// Simple store without zustand dep — fallback to a tiny pub/sub
import { useEffect, useState } from "react";

const CURRENT = fiscalYearOf(isoToday());
export const FISCAL_YEARS = [CURRENT - 2, CURRENT - 1, CURRENT, CURRENT + 1];

let _fy = CURRENT;
const listeners = new Set<(y: number) => void>();

export function useFiscalYear() {
  const [fy, setFyState] = useState(_fy);
  useEffect(() => {
    const l = (y: number) => setFyState(y);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return {
    fy,
    setFy: (y: number) => {
      _fy = y;
      listeners.forEach((l) => l(y));
    },
  };
}

export function fiscalYearRange(fy: number): { start: string; end: string } {
  return { start: `${fy}-04-01`, end: `${fy + 1}-03-31` };
}

// suppress unused
void create;
