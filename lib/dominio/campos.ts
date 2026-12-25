/** Regras dos campos, iguais no formulário e no servidor. */
import { z } from 'zod';

export const SENHA_MINIMA = 12;
export const Nome = z.string().trim().min(2, 'Escreva o nome.').max(120, 'O nome pode ter até 120 caracteres.');
export const Email = z.string().trim().toLowerCase().pipe(z.email('Confira o e-mail.').max(254));
/** 72 bytes é o que o bcrypt lê; o resto seria ignorado em silêncio. */
export const Senha = z.string().min(SENHA_MINIMA, `A senha precisa de ${SENHA_MINIMA} caracteres ou mais.`).refine((v) => new TextEncoder().encode(v).length <= 72, 'A senha é longa demais. Use até 72 caracteres.');
export const Titulo = z.string().trim().min(3, 'O título precisa de 3 letras ou mais.').max(160, 'O título pode ter até 160 caracteres.');
export const Id = z.number().int().positive();
export const Uuid = z.string().regex(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
export const Dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Confira a data.').refine((v) => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v), 'Confira a data.');
/** `1,5` e `1.5` valem o mesmo. */
export const numeroDe = (v: string): number => (v.trim() === '' ? NaN : Number(v.trim().replace(',', '.')));
export const Situacao = z.enum(['rascunho', 'publicado', 'inativo']);
