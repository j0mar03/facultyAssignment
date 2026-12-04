import React, { createContext, useContext, useState } from 'react';

export interface ActiveTerm {
  semester: string;
  academicYear: string;
}

const DEFAULT_TERM: ActiveTerm = {
  semester: 'Second',
  academicYear: '2026-2027',
};

const STORAGE_KEY = 'flms_active_term';

interface TermContextValue {
  term: ActiveTerm;
  setTerm: (next: ActiveTerm) => void;
}

const TermContext = createContext<TermContextValue>({
  term: DEFAULT_TERM,
  setTerm: () => {},
});

const readStoredTerm = (): ActiveTerm => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_TERM;
    const parsed = JSON.parse(raw);
    return {
      semester: parsed?.semester || DEFAULT_TERM.semester,
      academicYear: parsed?.academicYear || DEFAULT_TERM.academicYear,
    };
  } catch {
    return DEFAULT_TERM;
  }
};

export const TermProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [term, setTermState] = useState<ActiveTerm>(readStoredTerm);

  const setTerm = (next: ActiveTerm) => {
    setTermState(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <TermContext.Provider value={{ term, setTerm }}>
      {children}
    </TermContext.Provider>
  );
};

export const useTerm = () => useContext(TermContext);
