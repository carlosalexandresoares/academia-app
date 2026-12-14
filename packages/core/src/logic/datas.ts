import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export const DIA_MS = 86_400_000;

export function paraData(d: string | Date): Date {
  return typeof d === 'string' ? parseISO(d) : d;
}

/** Segunda-feira da semana (formato AAAA-MM-DD). */
export function inicioSemana(d: string | Date): string {
  return format(startOfWeek(paraData(d), { weekStartsOn: 1 }), 'yyyy-MM-dd');
}

export function diaISO(d: string | Date = new Date()): string {
  return format(paraData(d), 'yyyy-MM-dd');
}

export function agoraISO(): string {
  return format(new Date(), "yyyy-MM-dd'T'HH:mm:ss");
}

export function diasEntre(a: string | Date, b: string | Date): number {
  return differenceInCalendarDays(paraData(b), paraData(a));
}

export function somarDias(d: string | Date, n: number): string {
  return diaISO(addDays(paraData(d), n));
}

export function formatarData(d: string | Date, padrao = 'dd/MM/yyyy'): string {
  return format(paraData(d), padrao, { locale: ptBR });
}
