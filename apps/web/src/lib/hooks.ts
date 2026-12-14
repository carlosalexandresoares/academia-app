import { criarContexto, EXERCICIOS, type Exercicio } from '@academia/core';
import { useEffect, useMemo, useState } from 'react';
import { lerConfig, useDados } from '../store/dados';

export const useBanco = () => useDados((s) => s.banco);

export function useCtx() {
  const banco = useBanco();
  return useMemo(() => criarContexto(banco), [banco]);
}

/** Biblioteca + exercícios personalizados. */
export function useExercicios(): Exercicio[] {
  const custom = useDados((s) => s.banco.exercicios);
  return useMemo(() => [...EXERCICIOS, ...custom.filter((e) => !e.deleted).map((e) => ({ ...e, personalizado: true }))], [custom]);
}

export function useConfig(chave: string, padrao: string) {
  const banco = useBanco();
  return lerConfig(banco, chave, padrao);
}

export function usePerfil() {
  return useDados((s) => s.banco.perfil.find((p) => !p.deleted) ?? null);
}

/** Re-renderiza a cada `ms` (cronômetros). */
export function useAgora(ms = 1000, ativo = true) {
  const [agora, setAgora] = useState(Date.now());
  useEffect(() => {
    if (!ativo) return;
    const t = setInterval(() => setAgora(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms, ativo]);
  return agora;
}

/** Aplica o tema (sistema/claro/escuro) no <html>. */
export function useTema() {
  const tema = useConfig('tema', 'sistema');
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const aplicar = () => {
      const escuro = tema === 'escuro' || (tema === 'sistema' && mq.matches);
      document.documentElement.dataset.tema = escuro ? 'escuro' : 'claro';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', escuro ? '#0b0f0d' : '#f4f6f5');
    };
    aplicar();
    mq.addEventListener('change', aplicar);
    return () => mq.removeEventListener('change', aplicar);
  }, [tema]);
}
