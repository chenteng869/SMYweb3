import { create } from 'zustand';

interface User {
  id: number;
  name: string;
  phone?: string;
  email?: string;
  avatar?: string;
  dlcLevel: number;
  dvcBalance: number;
  usdtBalance: number;
  kycStatus: string;
  inviteCode?: string;
}

interface AuthState {
  token: string | null;
  user: User | null;
  isAuthenticated: boolean;
  setAuth: (token: string, user: User) => void;
  setUser: (user: Partial<User>) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: localStorage.getItem('member_token'),
  user: localStorage.getItem('member_user') ? JSON.parse(localStorage.getItem('member_user')!) : null,
  isAuthenticated: !!localStorage.getItem('member_token'),

  setAuth: (token, user) => {
    localStorage.setItem('member_token', token);
    localStorage.setItem('member_user', JSON.stringify(user));
    set({ token, user, isAuthenticated: true });
  },

  setUser: (partialUser) =>
    set((state) => {
      const updated = { ...state.user, ...partialUser } as User;
      localStorage.setItem('member_user', JSON.stringify(updated));
      return { user: updated };
    }),

  logout: () => {
    localStorage.removeItem('member_token');
    localStorage.removeItem('member_user');
    set({ token: null, user: null, isAuthenticated: false });
  },
}));
