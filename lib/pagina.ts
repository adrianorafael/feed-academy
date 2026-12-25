import { notFound } from 'next/navigation';

export type Parametros = Record<string, string | string[] | undefined>;
/** O primeiro valor, aparado e com tamanho limitado. */
export const um = (v: string | string[] | undefined, maximo = 200): string => (Array.isArray(v) ? v[0] ?? '' : v ?? '').trim().slice(0, maximo);
export const paginaDe = (v: string | string[] | undefined): number => { const n = Number(um(v)); return Number.isInteger(n) && n >= 1 && n <= 5000 ? n : 1; };
/** Identificador numérico do endereço. Outra coisa não existe. */
export function idDe(v: string): number { if (!/^[1-9]\d{0,14}$/.test(v)) notFound(); return Number(v); }
export const ehUuid = (v: string): boolean => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
export function uuidDe(v: string): string { if (!ehUuid(v)) notFound(); return v; }
