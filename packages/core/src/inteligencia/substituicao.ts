import type { Exercicio, Perfil } from '../tipos';
import { exercicioPermitido } from './gerador';

export interface Substituto { exercicio: Exercicio; pontos: number; motivos: string[] }

/**
 * Substitutos ordenados por pontuação: mesmo padrão (+3), mesmo músculo (+2), já feito (+1).
 * Obrigatórios: equipamento disponível, nível compatível e fora das limitações.
 */
export function listarSubstitutos(atual: Exercicio, todos: Exercicio[], perfil: Perfil | null, jaFeitos: Set<string>, limite = 8): Substituto[] {
  const filtro = {
    nivel: perfil?.nivel ?? 'avancado',
    equipamentos: perfil?.equipamentos?.length ? perfil.equipamentos : (['barra', 'halteres', 'maquina', 'cabo', 'barra_fixa', 'kettlebell', 'elastico'] as const).slice(),
    limitacoes: perfil?.limitacoes ?? [],
  };
  const out: Substituto[] = [];
  for (const e of todos) {
    if (e.id === atual.id || !exercicioPermitido(e, filtro)) continue;
    let pontos = 0;
    const motivos: string[] = [];
    if (e.padrao === atual.padrao) { pontos += 3; motivos.push('mesmo movimento'); }
    if (e.grupo === atual.grupo) { pontos += 2; motivos.push('mesmo músculo'); }
    if (pontos === 0) continue;
    if (jaFeitos.has(e.id)) { pontos += 1; motivos.push('tem histórico de carga'); }
    out.push({ exercicio: e, pontos, motivos });
  }
  return out.sort((a, b) => b.pontos - a.pontos).slice(0, limite);
}
