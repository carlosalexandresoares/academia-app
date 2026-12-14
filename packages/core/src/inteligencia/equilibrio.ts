import { diaISO, diasEntre, somarDias } from '../logic/datas';
import { empurrarPuxar, FAIXA_VOLUME, GRUPOS_PRINCIPAIS, seriesPorGrupo } from '../logic/volume';
import { NOMES_GRUPO, type Exercicio, type Grupo, type Padrao } from '../tipos';
import { diasDeHistorico, seriesDasSessoes, sessoesEntre, type Ctx } from './contexto';
import { exercicioPermitido } from './gerador';

export interface Alerta {
  tipo: 'abaixo' | 'proporcao' | 'esquecido';
  grupo?: Grupo;
  texto: string;
  sugestao?: { id: string; nome: string };
}

function sugerir(ctx: Ctx, filtro: (e: Exercicio) => boolean) {
  const p = ctx.perfil;
  const todos = Object.values(ctx.exercicios).filter(filtro);
  const ok = p?.equipamentos?.length
    ? todos.filter((e) => exercicioPermitido(e, { nivel: ctx.nivel, equipamentos: p.equipamentos ?? [], limitacoes: p.limitacoes ?? [] }))
    : todos;
  const e = (ok[0] ?? todos[0]);
  return e ? { id: e.id, nome: e.nome } : undefined;
}

const porGrupo = (g: Grupo) => (e: Exercicio) => e.grupo === g;
const porPadrao = (ps: Padrao[]) => (e: Exercicio) => ps.includes(e.padrao);

/** Séries dos últimos 7 dias por grupo e alertas de desequilíbrio. */
export function analisarEquilibrio(ctx: Ctx, hoje: Date | string = new Date()) {
  const h = diaISO(hoje);
  const semana = seriesDasSessoes(ctx, sessoesEntre(ctx, somarDias(h, -6), somarDias(h, 1)));
  const grupos = seriesPorGrupo(semana, ctx.exercicios);
  const alertas: Alerta[] = [];
  const historico = diasDeHistorico(ctx, hoje);
  const [min, max] = FAIXA_VOLUME[ctx.nivel];
  const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString('pt-BR');

  if (historico >= 7) {
    for (const g of GRUPOS_PRINCIPAIS) {
      if (grupos[g] < min) {
        alertas.push({ tipo: 'abaixo', grupo: g, texto: `${NOMES_GRUPO[g]}: ${fmt(grupos[g])} séries nos últimos 7 dias, o ideal para você é ${min} a ${max}.`, sugestao: sugerir(ctx, porGrupo(g)) });
      }
    }
    const { empurrar, puxar } = empurrarPuxar(semana, ctx.exercicios);
    if (empurrar > 0 && puxar < empurrar) {
      alertas.push({ tipo: 'proporcao', texto: `Puxar (${puxar} séries) abaixo de empurrar (${empurrar}): equilibre com mais remadas e puxadas.`, sugestao: sugerir(ctx, porPadrao(['puxar_horizontal'])) });
    }
    if (grupos.quadriceps > 0 && grupos.posterior < (grupos.quadriceps * 2) / 3) {
      alertas.push({ tipo: 'proporcao', grupo: 'posterior', texto: `Posterior de coxa (${fmt(grupos.posterior)}) abaixo de 2/3 do quadríceps (${fmt(grupos.quadriceps)}).`, sugestao: sugerir(ctx, porPadrao(['dobrar_quadril', 'flexao_joelho'])) });
    }
  }

  if (historico >= 10) {
    for (const g of GRUPOS_PRINCIPAIS) {
      const ultima = ultimaVezGrupo(ctx, g);
      const dias = ultima ? diasEntre(ultima, h) : historico;
      if (dias >= 10) alertas.push({ tipo: 'esquecido', grupo: g, texto: `${NOMES_GRUPO[g]} sem nenhuma série há ${dias} dias.`, sugestao: sugerir(ctx, porGrupo(g)) });
    }
  }
  return { porGrupo: grupos, alertas };
}

/** Data (AAAA-MM-DD) da última sessão com série válida para o grupo (principal ou secundário de composto). */
export function ultimaVezGrupo(ctx: Ctx, g: Grupo): string | null {
  for (let i = ctx.sessoes.length - 1; i >= 0; i--) {
    const ss = ctx.seriesPorSessao.get(ctx.sessoes[i].id) ?? [];
    const achou = ss.some((s) => {
      if (s.tipo === 'aquecimento' || s.reps <= 0) return false;
      const e = ctx.exercicios[s.exercicio_id];
      return !!e && (e.grupo === g || (e.composto && e.secundarios.includes(g)));
    });
    if (achou) return diaISO(ctx.sessoes[i].inicio);
  }
  return null;
}
