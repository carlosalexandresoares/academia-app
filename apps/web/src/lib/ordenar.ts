import { useState, type DragEvent } from 'react';

/** Move um item de posição. */
export function mover<T>(lista: T[], de: number, para: number): T[] {
  const c = [...lista];
  const [x] = c.splice(de, 1);
  c.splice(para, 0, x);
  return c;
}

/** Arrastar para reordenar (mouse). No toque, use os botões ↑ ↓. */
export function useArrastar(onSoltar: (de: number, para: number) => void) {
  const [arrastando, setArrastando] = useState<number | null>(null);
  const [alvo, setAlvo] = useState<number | null>(null);
  const props = (i: number) => ({
    draggable: true,
    onDragStart: (e: DragEvent) => { setArrastando(i); e.dataTransfer.effectAllowed = 'move'; },
    onDragOver: (e: DragEvent) => { e.preventDefault(); if (alvo !== i) setAlvo(i); },
    onDragEnd: () => { setArrastando(null); setAlvo(null); },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      if (arrastando != null && arrastando !== i) onSoltar(arrastando, i);
      setArrastando(null); setAlvo(null);
    },
    className: arrastando === i ? 'arrastando' : alvo === i && arrastando != null ? 'alvo-drop' : '',
  });
  return props;
}
