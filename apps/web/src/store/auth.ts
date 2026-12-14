import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Usuario { id: string; email: string; nome: string | null }

interface Auth {
  token: string | null;
  usuario: Usuario | null;
  entrar(token: string, usuario: Usuario): void;
  sair(): void;
}

export const useAuth = create<Auth>()(persist((set) => ({
  token: null,
  usuario: null,
  entrar: (token, usuario) => set({ token, usuario }),
  sair: () => set({ token: null, usuario: null }),
}), { name: 'academia-auth' }));
