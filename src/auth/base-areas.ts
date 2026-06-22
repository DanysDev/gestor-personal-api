import { AreaKind } from '@prisma/client';

interface BaseArea {
  name: string;
  kind: AreaKind;
  color: string;
}

export const BASE_AREAS: BaseArea[] = [
  { name: 'Personal', kind: AreaKind.OTRO, color: '#0F766E' },
  { name: 'Trabajo', kind: AreaKind.TRABAJO, color: '#4F46E5' },
  { name: 'Salud', kind: AreaKind.SALUD, color: '#16A34A' },
  { name: 'Finanzas', kind: AreaKind.FINANZAS, color: '#D97706' },
  { name: 'Aprendizaje', kind: AreaKind.APRENDIZAJE, color: '#7C3AED' },
  { name: 'Creatividad', kind: AreaKind.CREATIVIDAD, color: '#E11D48' },
];
