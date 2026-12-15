type QrOptions = { width?: number; margin?: number };
type QrLib = { toDataURL: (text: string, options?: QrOptions) => Promise<string> };

/**
 * Gera o QR Code como data URL. O pacote `qrcode` é CommonJS e o import dinâmico
 * pode vir com as funções no namespace (dev) ou em `default` (build de produção).
 */
export async function qrDataUrl(text: string, width = 300, margin = 4): Promise<string> {
  const imported = (await import('qrcode')) as unknown as QrLib & { default?: QrLib };
  const lib = typeof imported.toDataURL === 'function' ? imported : imported.default;
  if (!lib || typeof lib.toDataURL !== 'function') {
    throw new Error('Não foi possível gerar o QR Code neste navegador.');
  }
  return lib.toDataURL(text, { width, margin });
}
