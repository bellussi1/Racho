export interface Person {
  id: string;
  name: string;
  userId?: string | undefined;
}
export interface Expense {
  id: string;
  title: string;
  date: string;
  category: string;
  total: number;
  paid: Record<string, number>;
  shares: Record<string, number>;
  voided: boolean;
  authorId: string;
  notes?: string | undefined;
  method?: string | undefined;
  weights?: Record<string, number> | undefined;
  items?: { name: string; quantity: number; unit: number; people: string[] }[] | undefined;
  discount?: number | undefined;
  extra?: number | undefined;
}
export interface Settlement {
  id: string;
  from: string;
  to: string;
  amount: number;
  status: 'pending' | 'confirmed' | 'disputed' | 'reversed';
  date: string;
}
export interface Group {
  id: string;
  name: string;
  type: string;
  people: Person[];
  expenses: Expense[];
  settlements: Settlement[];
  version: number;
  ownerId: string;
  budget?: number | undefined;
  archived?: boolean | undefined;
  description?: string | undefined;
}
export interface Session {
  token: string;
  userId: string;
  name: string;
  provider?: 'guest' | 'google' | 'local';
  email?: string | undefined;
}
