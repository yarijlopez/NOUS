import { createContext } from 'react';
export const TaskContext = createContext<(() => void) | null>(null);
