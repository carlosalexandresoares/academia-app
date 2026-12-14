/** Lê uma imagem e reduz para no máximo `lado` px (JPEG), devolvendo um data URL. */
export function comprimirImagem(arquivo: File, lado = 1080, qualidade = 0.8): Promise<string> {
  return new Promise((ok, erro) => {
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      const esc = Math.min(1, lado / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * esc);
      c.height = Math.round(img.height * esc);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', qualidade));
    };
    img.onerror = () => { URL.revokeObjectURL(url); erro(new Error('Imagem inválida')); };
    img.src = url;
  });
}

export function baixarArquivo(nome: string, conteudo: string, tipo: string) {
  const blob = new Blob([conteudo], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Compartilha pelo sistema (Drive, e-mail, WhatsApp) quando possível; senão baixa. */
export async function compartilharArquivo(nome: string, conteudo: string, tipo: string) {
  const arquivo = new File([conteudo], nome, { type: tipo });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [arquivo] })) {
    try { await nav.share({ files: [arquivo], title: nome }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  baixarArquivo(nome, conteudo, tipo);
}
