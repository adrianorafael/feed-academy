'use client';
import { useState } from 'react';
import type { QuestaoAberta } from '@/lib/dominio/avaliacao';
import { Questoes, type Respostas } from './avaliacao';

export function PreviaDaAvaliacao({ questoes }: { questoes: QuestaoAberta[] }) {
  const [r, setR] = useState<Respostas>({});
  return <Questoes questoes={questoes} respostas={r} aoMudar={setR} />;
}
