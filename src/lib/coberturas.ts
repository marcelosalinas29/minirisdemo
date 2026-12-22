import { create } from 'zustand';
import { supabase } from '@/integrations/supabase/client';

export type Autorizacion = 'completar' | 'no' | 'algunos' | 'siempre' | 'sin_convenio';
export const AUTORIZACION_LABELS: Record<Autorizacion, string> = {
  completar: 'Falta completar',
  no: 'No pide autorización',
  algunos: 'Pide para algunos estudios',
  siempre: 'Pide siempre',
  sin_convenio: 'Sin convenio',
};

export interface Cobertura {
  id: string; nombre: string; alias: string[]; autorizacion: Autorizacion;
  estudios_autorizan: string[]; como_se_pide: string | null; trae: string; activo: boolean;
}
export interface EstudioWeb {
  id: string; grupo: string; etiqueta: string; estudio: string; preparacion: string; activo: boolean; orden: number;
}

/** Para comparar: sin tildes, puntos, espacios ni mayúsculas. "PREV. SALUD" y "Prev Salud" dan lo mismo. */
export function claveCobertura(t: string): string {
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Devuelve el nombre oficial de la cobertura. Un importe solo ("50000", "50.000 transf") es un particular:
 * se guarda "Particular $50.000", así no se pierde el valor. Lo que no se reconoce queda como se escribió.
 */
export function coberturaOficial(texto: string, lista: Pick<Cobertura, 'nombre' | 'alias'>[]): string {
  const t = texto.trim();
  if (!t) return '';
  const importe = t.match(/^\$?\s*(\d{1,3}(?:\.\d{3})+|\d{4,7})\s*([A-Za-zÁÉÍÓÚáéíóú ]*)$/);
  if (importe) {
    const n = Number(importe[1].replace(/\./g, '')).toString().replace(/\B(?=(\d{3})+$)/g, '.');
    return `Particular $${n}${importe[2].trim() ? ' ' + importe[2].trim().toLowerCase() : ''}`;
  }
  const clave = claveCobertura(t);
  const c = lista.find((x) => claveCobertura(x.nombre) === clave || x.alias.some((a) => claveCobertura(a) === clave));
  return c ? c.nombre : t;
}

interface CoberturasStore {
  coberturas: Cobertura[]; estudios: EstudioWeb[]; cargado: boolean;
  cargar: (force?: boolean) => Promise<void>;
  oficial: (t: string) => string;
}
let enCurso: Promise<void> | null = null;

export const useCoberturas = create<CoberturasStore>()((set, get) => ({
  coberturas: [], estudios: [], cargado: false,
  cargar: async (force = false) => {
    if (get().cargado && !force) return;
    if (enCurso && !force) return enCurso;
    enCurso = (async () => {
      const [c, e] = await Promise.all([
        supabase.from('coberturas').select('*').order('nombre'),
        supabase.from('estudios_web').select('*').order('orden'),
      ]);
      // Si falla, los formularios siguen andando con texto libre, como siempre
      if (c.error || e.error) { console.error('Coberturas:', c.error || e.error); return; }
      set({ coberturas: (c.data ?? []) as unknown as Cobertura[], estudios: (e.data ?? []) as unknown as EstudioWeb[], cargado: true });
    })().finally(() => { enCurso = null; });
    return enCurso;
  },
  oficial: (t) => coberturaOficial(t, get().coberturas),
}));
