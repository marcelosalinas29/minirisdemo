import { describe, it, expect } from 'vitest';
import { coberturaOficial } from './coberturas';

const lista = [
  { nombre: 'Particular', alias: [] }, { nombre: 'Prevención Salud', alias: ['PREV SALUD'] }, { nombre: 'Prevención ART', alias: ['PREV ART'] },
  { nombre: 'Swiss Medical', alias: ['S MEDICAL'] }, { nombre: 'Sancor Salud', alias: ['SANCOR'] }, { nombre: 'Medifé', alias: [] },
];
const f = (t: string) => coberturaOficial(t, lista);

describe('nombre oficial de la cobertura', () => {
  it('une las formas reales de escribir la misma cobertura', () => {
    for (const t of ['PREV. SALUD', 'PREV SALUD', 'PREVENCION SALUD', ' prev. salud ']) expect(f(t)).toBe('Prevención Salud');
    for (const t of ['S. MEDICAL', 'S MEDICAL', 'SMEDICAL', 'SWISS MEDICAL']) expect(f(t)).toBe('Swiss Medical');
    expect(f('PREV. ART')).toBe('Prevención ART');
    expect(f('MEDIFE')).toBe('Medifé');
    expect(f('particular')).toBe('Particular');
  });
  it('un importe es un particular y no se pierde el valor', () => {
    expect(f('50000')).toBe('Particular $50.000');
    expect(f('50.000')).toBe('Particular $50.000');
    expect(f('105000')).toBe('Particular $105.000');
    expect(f('50000  TRANSF')).toBe('Particular $50.000 transf');
  });
  it('no toca lo que no reconoce, ni lo ya convertido', () => {
    expect(f('MEDILAB')).toBe('MEDILAB');
    expect(f('')).toBe('');
    expect(f('123')).toBe('123');
    expect(f('Particular $50.000')).toBe('Particular $50.000');
  });
});
