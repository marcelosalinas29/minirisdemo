import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import AppLayout from '@/components/AppLayout';
import PruebaPaciente from '@/components/PruebaPaciente';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useClinicStore } from '@/store/useClinicStore';
import { AUTORIZACION_LABELS, useCoberturas, type Autorizacion, type Cobertura, type EstudioWeb } from '@/lib/coberturas';
import { formatStudyType } from '@/types/medical';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';

interface Pendiente { id: string; date: string; time: string; study_type: string; origen: string; cobertura: string | null; revision: string | null; revision_motivo: string | null; doctor_id: string | null; patients: { name: string; dni: string | null; phone: string } }
const soloDigitos = (t: string) => t.replace(/\D/g, '');

const TurnosWebPage = () => {
  const { isDoctor } = useAuth();
  const { coberturas, estudios, cargar } = useCoberturas();
  const [items, setItems] = useState<Pendiente[] | null>(null);
  const [enlace, setEnlace] = useState('');
  const [filtro, setFiltro] = useState('pendiente');

  const traer = useCallback(async () => {
    const { data, error } = await supabase.from('appointments')
      .select('id, date, time, study_type, origen, cobertura, revision, revision_motivo, doctor_id, patients(name, dni, phone)')
      .neq('origen', 'secretaria').eq('status', 'pending').gte('date', format(new Date(), 'yyyy-MM-dd'))
      .order('date').order('time').limit(500);
    if (error) { console.error(error); toast.error('No se pudieron cargar los turnos de la web'); setItems((s) => s ?? []); return; }
    setItems((data ?? []) as unknown as Pendiente[]);
  }, []);
  useEffect(() => { void cargar(true); void traer(); const t = setInterval(() => void traer(), 60000); return () => clearInterval(t); }, [cargar, traer]);

  useEffect(() => {
    supabase.from('web_config' as any).select('clave').maybeSingle().then(({ data }) => {
      const clave = (data as unknown as { clave: string } | null)?.clave;
      if (clave) setEnlace(`${window.location.origin}/pedir-turno.html#prueba=${clave}`);
    });
  }, []);

  const refrescar = () => { void traer(); void useClinicStore.getState().fetchAppointments(true); };
  const cambiar = async (p: Pendiente, upd: Record<string, unknown>, ok: string) => {
    const { data, error } = await supabase.from('appointments').update(upd).eq('id', p.id).select('id');
    if (error || !data?.length) { toast.error(error?.message ?? 'No se pudo guardar'); return; }
    toast.success(ok); refrescar();
  };
  const pendientes = (items ?? []).filter((i) => i.revision === 'pendiente');
  const lista = filtro === 'pendiente' ? pendientes : (items ?? []);
  const incompletas = coberturas.filter((c) => c.activo && c.autorizacion === 'completar').length;

  return (
    <AppLayout title="Turnos web">
      <div className="mx-auto max-w-4xl space-y-5 p-4">
        <h1 className="text-2xl font-bold">Turnos web</h1>
        <Tabs defaultValue="revisar">
          <TabsList className="h-auto flex-wrap justify-start">
            <TabsTrigger value="revisar">Por revisar{pendientes.length ? ` (${pendientes.length})` : ''}</TabsTrigger>
            <TabsTrigger value="coberturas">Coberturas{incompletas ? ` (${incompletas} sin completar)` : ''}</TabsTrigger>
            <TabsTrigger value="estudios">Preparaciones</TabsTrigger>
            <TabsTrigger value="probar">Probar como paciente</TabsTrigger>
          </TabsList>

          <TabsContent value="revisar" className="space-y-3 pt-3">
            <Select value={filtro} onValueChange={setFiltro}><SelectTrigger aria-label="Qué turnos mostrar" className="max-w-xs"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="pendiente">Falta revisar</SelectItem><SelectItem value="todos">Todos los pedidos por la web</SelectItem></SelectContent></Select>
            {items === null ? <p className="text-sm text-muted-foreground">Cargando…</p> : lista.length === 0 ? <p className="rounded-lg border border-border bg-card p-5 text-sm">{filtro === 'pendiente' ? 'No hay turnos para revisar. Los que no necesitan nada se confirman solos y van directo a la agenda.' : 'Todavía no hay turnos pedidos por la web.'}</p> :
              <ul className="space-y-3">{lista.map((p) => (
                <li key={p.id} className="space-y-3 rounded-lg border border-border bg-card p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <p className="font-semibold"><Link className="hover:underline" to={`/appointment/${p.id}`}>{p.patients.name}</Link></p>
                    <p className="text-sm font-medium tabular-nums">{format(new Date(p.date + 'T12:00:00'), "EEEE d 'de' MMMM", { locale: es })}, {p.time} h</p>
                  </div>
                  <p className="text-sm"><span className="font-medium uppercase">{formatStudyType(p.study_type)}</span><br /><span className="text-muted-foreground">{p.cobertura}, DNI {p.patients.dni || 'sin cargar'}, {p.patients.phone}</span></p>
                  {p.revision_motivo && p.revision === 'pendiente' && <ul className="list-disc rounded-md bg-status-late/10 py-2 pl-7 pr-3 text-sm">{p.revision_motivo.split('\n').map((m) => <li key={m}>{m}</li>)}</ul>}
                  <div className="flex flex-wrap gap-2">
                    {p.revision === 'pendiente' ? <Button size="sm" onClick={() => cambiar(p, { revision: 'ok' }, 'Turno confirmado')}>Confirmar turno</Button> : <span className="self-center text-sm font-medium text-status-arrived">Confirmado</span>}
                    <Button size="sm" variant="outline" asChild><a target="_blank" rel="noopener noreferrer" href={`https://wa.me/${soloDigitos(p.patients.phone)}`}>Escribir por WhatsApp</a></Button>
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => { if (window.confirm(`¿Cancelar el turno de ${p.patients.name}? El horario queda libre. Al paciente hay que avisarle.`)) void cambiar(p, { status: 'cancelled' }, 'Turno cancelado, el horario quedó libre'); }}>Cancelar turno</Button>
                  </div>
                </li>))}</ul>}
          </TabsContent>

          <TabsContent value="coberturas" className="space-y-3 pt-3">
            <p className="text-sm text-muted-foreground">Con “Falta completar”, el turno se guarda pero siempre pasa por la secretaría. Los cambios se guardan solos.</p>
            {coberturas.map((c) => <FilaCobertura key={c.id} c={c} estudios={estudios} onGuardado={() => void cargar(true)} />)}
            <NuevaCobertura existentes={coberturas} onGuardado={() => void cargar(true)} />
          </TabsContent>

          <TabsContent value="estudios" className="space-y-3 pt-3">
            <p className="text-sm text-muted-foreground">{isDoctor ? 'Es el texto que recibe el paciente. Apagá un estudio para que no se pueda pedir solo.' : 'Es el texto que recibe el paciente. Solo un médico puede cambiarlo.'}</p>
            {estudios.map((e) => <FilaEstudio key={e.id} e={e} editable={isDoctor} onGuardado={() => void cargar(true)} />)}
          </TabsContent>

          <TabsContent value="probar" className="space-y-6 pt-3">
            {enlace && <div className="space-y-3 rounded-lg border border-border bg-card p-4">
              <h2 className="font-semibold">Página del paciente, sin usuario ni clave</h2>
              <p className="text-sm">Es la página que va a usar el público. Por ahora solo abre con este enlace de prueba: no lo compartas en redes.</p>
              <div className="flex flex-wrap gap-2"><Button asChild><a href={enlace} target="_blank" rel="noopener noreferrer">Abrir la página</a></Button>
                <Button variant="outline" onClick={() => navigator.clipboard.writeText(enlace).then(() => toast.success('Enlace copiado'), () => toast.error('No se pudo copiar'))}>Copiar enlace</Button></div>
            </div>}<PruebaPaciente onReservado={refrescar} /></TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

async function guardar(tabla: 'coberturas' | 'estudios_web', id: string, upd: Record<string, unknown>): Promise<boolean> {
  const { data, error } = await supabase.from(tabla as 'coberturas').update({ ...upd, updated_at: new Date().toISOString() }).eq('id', id).select('id');
  if (error || !data?.length) { toast.error(error?.message ?? 'No se pudo guardar'); return false; }
  toast.success('Guardado');
  return true;
}

const FilaCobertura = ({ c, estudios, onGuardado }: { c: Cobertura; estudios: EstudioWeb[]; onGuardado: () => void }) => {
  const [como, setComo] = useState(c.como_se_pide ?? '');
  const [trae, setTrae] = useState(c.trae);
  const g = async (upd: Record<string, unknown>) => { if (await guardar('coberturas', c.id, upd)) onGuardado(); };
  const pide = c.autorizacion === 'algunos' || c.autorizacion === 'siempre';
  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-40 flex-1 font-semibold">{c.nombre}</p>
        <Select value={c.autorizacion} onValueChange={(v) => void g({ autorizacion: v as Autorizacion })}>
          <SelectTrigger aria-label={`Autorización de ${c.nombre}`} className={`w-64 ${c.autorizacion === 'completar' ? 'border-status-late' : ''}`}><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(AUTORIZACION_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {c.autorizacion === 'algunos' && <div className="flex flex-wrap gap-1.5" role="group" aria-label="Estudios que piden autorización">{estudios.map((e) => { const on = c.estudios_autorizan.includes(e.id); return <Button key={e.id} type="button" size="sm" className="h-8" aria-pressed={on} variant={on ? 'default' : 'outline'} onClick={() => void g({ estudios_autorizan: on ? c.estudios_autorizan.filter((x) => x !== e.id) : [...c.estudios_autorizan, e.id] })}>{e.grupo === 'Doppler' ? `Doppler: ${e.etiqueta}` : e.etiqueta}</Button>; })}</div>}
      <div className="grid gap-3 sm:grid-cols-2">
        {pide && <div className="space-y-1"><Label htmlFor={'c' + c.id}>Cómo se pide</Label><Input id={'c' + c.id} value={como} onChange={(e) => setComo(e.target.value)} onBlur={() => { if (como !== (c.como_se_pide ?? '')) void g({ como_se_pide: como.trim() || null }); }} placeholder="Teléfono, página o correo" /></div>}
        <div className="space-y-1"><Label htmlFor={'t' + c.id}>Qué trae el paciente</Label><Input id={'t' + c.id} value={trae} onChange={(e) => setTrae(e.target.value)} onBlur={() => { if (trae.trim() && trae !== c.trae) void g({ trae: trae.trim() }); }} /></div>
      </div>
    </div>
  );
};

const NuevaCobertura = ({ existentes, onGuardado }: { existentes: Cobertura[]; onGuardado: () => void }) => {
  const [nombre, setNombre] = useState('');
  const { oficial } = useCoberturas();
  const agregar = async () => {
    const n = nombre.trim().replace(/\s+/g, ' ');
    if (!n) return;
    const ya = oficial(n);
    if (existentes.some((c) => c.nombre === ya)) { toast.error(`Ya está en la lista como ${ya}`); return; }
    const { error } = await supabase.from('coberturas').insert({ nombre: n });
    if (error) { toast.error(error.message); return; }
    toast.success('Cobertura agregada'); setNombre(''); onGuardado();
  };
  return (
    <form className="flex flex-wrap items-end gap-2 pt-2" onSubmit={(e) => { e.preventDefault(); void agregar(); }}>
      <div className="flex-1 space-y-1"><Label htmlFor="nueva-cob">Agregar cobertura</Label><Input id="nueva-cob" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre oficial" /></div>
      <Button type="submit" disabled={!nombre.trim()}>Agregar</Button>
    </form>
  );
};

const FilaEstudio = ({ e, editable, onGuardado }: { e: EstudioWeb; editable: boolean; onGuardado: () => void }) => {
  const [txt, setTxt] = useState(e.preparacion);
  return (
    <div className="space-y-2 rounded-lg border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-3"><Label htmlFor={'e' + e.id} className="font-semibold">{e.grupo === 'Doppler' ? `Doppler: ${e.etiqueta}` : e.etiqueta}</Label>
        <Switch aria-label={`${e.etiqueta} se puede pedir por la web`} checked={e.activo} disabled={!editable} onCheckedChange={async (v) => { if (await guardar('estudios_web', e.id, { activo: v })) onGuardado(); }} /></div>
      <Textarea id={'e' + e.id} rows={2} value={txt} readOnly={!editable} onChange={(x) => setTxt(x.target.value)} onBlur={async () => { if (editable && txt !== e.preparacion && await guardar('estudios_web', e.id, { preparacion: txt.trim() })) onGuardado(); }} />
    </div>
  );
};

export default TurnosWebPage;
