import { diasEntre, paraData } from './datas';

export const media = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/**
 * Média móvel por tempo: para cada ponto, a média dos valores dos últimos `dias` dias (inclusive).
 * Os pontos devem estar em ordem de data.
 */
export function mediaMovel<T extends { data: string; valor: number }>(pontos: T[], dias = 7) {
  return pontos.map((p, i) => {
    const janela: number[] = [];
    for (let j = i; j >= 0; j--) {
      if (diasEntre(pontos[j].data, p.data) >= dias) break;
      janela.push(pontos[j].valor);
    }
    return { data: p.data, valor: p.valor, media: media(janela) };
  });
}

export function regressaoLinear(pontos: { x: number; y: number }[]) {
  const n = pontos.length;
  if (n < 2) return null;
  const mx = media(pontos.map((p) => p.x));
  const my = media(pontos.map((p) => p.y));
  const num = pontos.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0);
  const den = pontos.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  if (den === 0) return null;
  const b = num / den;
  return { a: my - b * mx, b };
}

/** Linha de tendência sobre pontos datados: devolve o valor previsto em cada ponto. */
export function linhaTendencia(pontos: { data: string; valor: number }[]) {
  if (pontos.length < 2) return pontos.map(() => null);
  const t0 = paraData(pontos[0].data).getTime();
  const reg = regressaoLinear(pontos.map((p) => ({ x: (paraData(p.data).getTime() - t0) / 86_400_000, y: p.valor })));
  if (!reg) return pontos.map(() => null);
  return pontos.map((p) => reg.a + reg.b * ((paraData(p.data).getTime() - t0) / 86_400_000));
}
