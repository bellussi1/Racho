import { integer } from './money';

function validDocument(digits: string): boolean {
  if (![11, 14].includes(digits.length) || /^(\d)\1+$/.test(digits)) return false;
  for (let n = digits.length - 2; n < digits.length; n++) {
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const weight = digits.length === 11 ? n + 1 - i : 2 + ((n - i - 1) % 8);
      sum += Number(digits[i]) * weight;
    }
    const remainder = sum % 11;
    if (Number(digits[n]) !== (remainder < 2 ? 0 : 11 - remainder)) return false;
  }
  return true;
}

export function normalizePixKey(key: string): string {
  const value = key.trim().toLowerCase();
  if (/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value)) return value;
  if (
    value.length <= 77 &&
    /^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(value)
  )
    return value;
  const digits = value.replace(/[\s()./-]/g, '');
  if (/^\+[1-9]\d{7,14}$/.test(digits) || (/^\d+$/.test(digits) && validDocument(digits)))
    return digits;
  throw new Error('Confira a chave Pix. Em telefones inclua o código do país, como +55.');
}

function label(text: string, size: number): string {
  const value = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .trim()
    .slice(0, size);
  if (!value) throw new Error('Informe nome e cidade do recebedor.');
  return value;
}

function field(tag: string, text: string): string {
  if (text.length > 99) throw new Error('Campo Pix muito longo.');
  return tag + String(text.length).padStart(2, '0') + text;
}

function crc16(data: string): string {
  let crc = 0xffff;
  for (const char of data) {
    crc ^= char.charCodeAt(0) << 8;
    for (let bit = 0; bit < 8; bit++) crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function pix(key: string, name: string, city: string, amount?: number): string {
  const info = field('00', 'br.gov.bcb.pix') + field('01', normalizePixKey(key));
  let payload = '000201' + field('26', info) + '520400005303986';
  if (amount !== undefined) {
    const cents = BigInt(integer(amount, 1));
    const decimal = String(cents / 100n) + '.' + String(cents % 100n).padStart(2, '0');
    if (decimal.length > 13) throw new Error('Valor acima do limite do formato Pix.');
    payload += field('54', decimal);
  }
  payload +=
    '5802BR' + field('59', label(name, 25)) + field('60', label(city, 15)) + '62070503***6304';
  return payload + crc16(payload);
}
