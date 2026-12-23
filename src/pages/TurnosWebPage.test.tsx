import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({ filas: [] as Record<string, unknown>[], updates: [] as unknown[], rpc: vi.fn(), doctor: true }));
const COB = [
  { id: 'c1', nombre: 'OSDE', alias: [], autorizacion: 'no', estudios_autorizan: [], como_se_pide: null, trae: 'Orden', activo: true },
  { id: 'c2', nombre: 'Prevención Salud', alias: ['PREV SALUD'], autorizacion: 'completar', estudios_autorizan: [], como_se_pide: null, trae: 'Orden', activo: true },
];
const EST = [{ id: 'mama', grupo: 'Mujer', etiqueta: 'Mamaria', estudio: 'Ecografía Mamaria', preparacion: 'Sin preparación', activo: true, orden: 1 }];

vi.mock('@/components/AppLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ isDoctor: h.doctor }) }));
vi.mock('@/store/useClinicStore', () => ({ useClinicStore: { getState: () => ({ fetchAppointments: vi.fn() }) } }));
vi.mock('@/integrations/supabase/client', () => {
  const q = (tabla: string) => {
    let upd: unknown = null;
    const o: Record<string, unknown> = {};
    for (const m of ['select', 'neq', 'eq', 'gte', 'order', 'limit', 'maybeSingle']) o[m] = () => o;
    o.update = (u: unknown) => { upd = u; h.updates.push([tabla, u]); return o; };
    o.then = (ok: (v: unknown) => void) => ok({ data: upd ? [{ id: 'x' }] : tabla === 'coberturas' ? COB : tabla === 'estudios_web' ? EST : h.filas, error: null });
    return o;
  };
  return { supabase: { from: q, rpc: h.rpc } };
});

import TurnosWebPage from './TurnosWebPage';
import CoberturaInput from '@/components/CoberturaInput';
import { useState } from 'react';

const fila = { id: 'a1', date: '2027-01-19', time: '08:20', study_type: 'Ecografía Mamaria', origen: 'web', cobertura: 'Avalian', revision: 'pendiente', revision_motivo: 'Revisar si Avalian pide autorización\nEl nombre no coincide con la ficha', doctor_id: null, patients: { name: 'GOMEZ MARIA', dni: '30111222', phone: '+5493482111111' } };
const abrir = () => render(<MemoryRouter><TurnosWebPage /></MemoryRouter>);
const pestana = (n: RegExp) => { const t = screen.getByRole('tab', { name: n }); fireEvent.mouseDown(t, { button: 0 }); fireEvent.click(t); };

beforeEach(() => { h.filas = []; h.updates = []; h.doctor = true; h.rpc.mockReset(); });

describe('Turnos web', () => {
  it('sin pendientes lo dice', async () => {
    abrir();
    expect(await screen.findByText(/No hay turnos para revisar/)).toBeTruthy();
  });
  it('muestra cada motivo y al confirmar guarda la revisión sin tocar el estado', async () => {
    h.filas = [fila];
    abrir();
    expect(await screen.findByText('El nombre no coincide con la ficha')).toBeTruthy();
    expect(screen.getByText('Escribir por WhatsApp').getAttribute('href')).toBe('https://wa.me/5493482111111');
    fireEvent.click(screen.getByText('Confirmar turno'));
    await waitFor(() => expect(h.updates).toEqual([['appointments', { revision: 'ok' }]]));
  });
  it('la secretaria no puede editar una preparación', async () => {
    h.doctor = false;
    abrir();
    pestana(/Preparaciones/);
    expect((await screen.findByLabelText('Mamaria') as HTMLTextAreaElement).readOnly).toBe(true);
  });
  it('el pedido de prueba manda los datos elegidos', async () => {
    const libre = { fecha: '2027-01-19', hora: '08:10', doctor_id: 'd1', medico: 'Salinas' };
    let vez = 0; // se piden de a 10 días: solo el primer tramo tiene lugar
    h.rpc.mockImplementation((n: string) => Promise.resolve(n === 'web_horarios' ? { data: vez++ ? [] : [libre], error: null } : { data: { confirmado: true, ...libre, estudio: 'x', preparacion: ['Vení'], trae: 'DNI' }, error: null }));
    abrir();
    pestana(/Probar como paciente/);
    fireEvent.click(await screen.findByRole('button', { name: 'Mamaria' }));
    fireEvent.click(await screen.findByRole('button', { name: '08:10' }));
    expect((screen.getByRole('button', { name: 'Pedir turno' }) as HTMLButtonElement).disabled).toBe(true); // falta la cobertura
    expect(h.rpc).toHaveBeenCalledWith('web_horarios', expect.objectContaining({ _estudios: ['mama'], _dias: 10 }));
  });
});

describe('casillero de obra social', () => {
  it('corrige al salir y no pierde el importe', async () => {
    const C = () => { const [v, s] = useState(''); return <CoberturaInput aria-label="os" value={v} onValue={s} />; };
    render(<C />);
    const i = screen.getByLabelText('os') as HTMLInputElement;
    for (const [a, b] of [['PREV. SALUD', 'Prevención Salud'], ['50000 transf', 'Particular $50.000 transf'], ['MEDILAB', 'MEDILAB']]) {
      fireEvent.change(i, { target: { value: a } }); fireEvent.blur(i);
      await waitFor(() => expect(i.value).toBe(b));
    }
  });
});
