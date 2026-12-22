import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { supabase } from '@/integrations/supabase/client';
import { useCoberturas } from '@/lib/coberturas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface Libre { fecha: string; hora: string; doctor_id: string; medico: string }
interface Resultado { confirmado: boolean; fecha: string; hora: string; medico: string; estudio: string; preparacion: string[]; trae: string }
const dia = (f: string) => format(new Date(f + 'T12:00:00'), "EEEE d 'de' MMMM", { locale: es });
const vacio = { ap: '', no: '', dni: '', na: '', te: '' };

/** Pide un turno con las mismas funciones que va a usar la página de NexoImagen. Guarda un turno real en esta base. */
const PruebaPaciente = ({ onReservado }: { onReservado: () => void }) => {
  const { estudios, coberturas } = useCoberturas();
  const [ids, setIds] = useState<string[]>([]);
  const [cob, setCob] = useState('');
  const [libres, setLibres] = useState<Libre[] | null>(null);
  const [doc, setDoc] = useState('todos');
  const [fecha, setFecha] = useState('');
  const [sel, setSel] = useState<Libre | null>(null);
  const [d, setD] = useState(vacio);
  const [enviando, setEnviando] = useState(false);
  const [res, setRes] = useState<Resultado | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    setSel(null);
    if (ids.length === 0) { setLibres(null); return; }
    let vigente = true;
    setLibres(null);
    // El servidor entrega hasta 1000 filas: se pide de a 10 días y se corta con dos semanas de oferta
    (async () => {
      const todo: Libre[] = [];
      for (let i = 0; i < 6; i++) {
        const desde = new Date(); desde.setDate(desde.getDate() + 1 + i * 10);
        const { data, error } = await supabase.rpc('web_horarios', { _estudios: ids, _desde: format(desde, 'yyyy-MM-dd'), _dias: 10 });
        if (!vigente) return;
        if (error) { toast.error(error.message); setLibres([]); return; }
        todo.push(...((data ?? []) as unknown as Libre[]));
        if (new Set(todo.map((x) => x.fecha)).size >= 10) break;
      }
      setLibres(todo);
    })();
    return () => { vigente = false; };
  }, [ids, version]);

  const medicos = useMemo(() => [...new Map((libres ?? []).map((l) => [l.doctor_id, l.medico])).entries()], [libres]);
  const filtrados = (libres ?? []).filter((l) => doc === 'todos' || l.doctor_id === doc);
  const fechas = [...new Set(filtrados.map((l) => l.fecha))];
  const fechaSel = fechas.includes(fecha) ? fecha : fechas[0];
  const grupos = [...new Set(estudios.filter((e) => e.activo).map((e) => e.grupo))];

  const reservar = async () => {
    if (!sel) return;
    setEnviando(true);
    const { data, error } = await supabase.rpc('web_reservar', {
      _estudios: ids, _doctor: sel.doctor_id, _fecha: sel.fecha, _hora: sel.hora, _cobertura: cob,
      _apellido: d.ap, _nombres: d.no, _dni: d.dni, _nacimiento: d.na || null, _telefono: d.te,
    });
    setEnviando(false);
    if (error) { toast.error(error.message); if (error.message.includes('libre')) setVersion((v) => v + 1); return; }
    setRes(data as unknown as Resultado);
    onReservado();
  };

  if (res) return (
    <div className="space-y-4 rounded-lg border border-border bg-card p-5">
      <h2 className="text-xl font-semibold">{res.confirmado ? 'Turno confirmado' : 'Horario guardado, a confirmar por la secretaría'}</h2>
      <p>{dia(res.fecha)}, {res.hora} h, con {res.medico}. <span className="uppercase">{res.estudio}</span></p>
      <div><p className="text-sm font-semibold">Lo que le decimos al paciente</p>
        <ul className="mt-1 list-disc pl-5 text-sm">{res.preparacion.map((p) => <li key={p}>{p}</li>)}<li>Traer: {res.trae}.</li></ul></div>
      <Button onClick={() => { setRes(null); setIds([]); setCob(''); setD(vacio); }}>Probar otro</Button>
    </div>
  );

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">Usa las mismas funciones que va a usar la página de NexoImagen y guarda un turno en esta agenda. Usá datos inventados.</p>
      <section className="space-y-3"><h2 className="font-semibold">1. Estudio</h2>
        {grupos.map((g) => <div key={g}><p className="mb-1.5 text-sm text-muted-foreground">{g}</p><div className="flex flex-wrap gap-2">
          {estudios.filter((e) => e.activo && e.grupo === g).map((e) => <Button key={e.id} type="button" size="sm" aria-pressed={ids.includes(e.id)} variant={ids.includes(e.id) ? 'default' : 'outline'} onClick={() => setIds((s) => s.includes(e.id) ? s.filter((x) => x !== e.id) : [...s, e.id])}>{e.etiqueta}</Button>)}
        </div></div>)}
      </section>
      <section className="space-y-2"><Label htmlFor="pp-cob" className="text-base font-semibold">2. Cobertura</Label>
        <Select value={cob} onValueChange={setCob}><SelectTrigger id="pp-cob" className="max-w-sm"><SelectValue placeholder="Elegí una" /></SelectTrigger>
          <SelectContent>{coberturas.filter((c) => c.activo).map((c) => <SelectItem key={c.id} value={c.nombre}>{c.nombre}</SelectItem>)}</SelectContent></Select>
      </section>
      {ids.length > 0 && <section className="space-y-3"><h2 className="font-semibold">3. Médico, día y hora</h2>
        {libres === null ? <p className="text-sm text-muted-foreground">Buscando horarios libres…</p> : fechas.length === 0 && doc === 'todos' ? <p className="text-sm">No hay horarios libres en los próximos 60 días. Revisá los horarios de los médicos en Configuración.</p> : <>
          <Select value={doc} onValueChange={(v) => { setDoc(v); setSel(null); }}><SelectTrigger aria-label="Médico" className="max-w-sm"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="todos">Cualquier médico</SelectItem>{medicos.map(([id, n]) => <SelectItem key={id} value={id}>{n}</SelectItem>)}</SelectContent></Select>
          <div className="flex gap-2 overflow-x-auto pb-2">{fechas.map((f) => <Button key={f} type="button" size="sm" className="shrink-0" variant={f === fechaSel ? 'default' : 'outline'} onClick={() => { setFecha(f); setSel(null); }}>{format(new Date(f + 'T12:00:00'), 'EEE d MMM', { locale: es })}</Button>)}</div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">{filtrados.filter((l) => l.fecha === fechaSel).map((l) => { const on = sel?.hora === l.hora && sel?.doctor_id === l.doctor_id; return <button key={l.hora + l.doctor_id} type="button" title={l.medico} aria-pressed={on} onClick={() => setSel(l)} className={cn('h-10 rounded-md border text-sm tabular-nums', on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:border-primary')}>{l.hora}</button>; })}</div>
          {sel && <p className="text-sm">{dia(sel.fecha)}, {sel.hora} h, con {sel.medico}.</p>}
        </>}
      </section>}
      <section className="space-y-3"><h2 className="font-semibold">4. Paciente</h2>
        <div className="grid gap-3 sm:grid-cols-2">{([['ap', 'Apellido', 'text'], ['no', 'Nombres', 'text'], ['dni', 'DNI', 'text'], ['na', 'Fecha de nacimiento', 'date'], ['te', 'Celular con característica', 'tel']] as const).map(([k, n, t]) => <div key={k} className="space-y-1"><Label htmlFor={'pp-' + k}>{n}</Label><Input id={'pp-' + k} type={t} value={d[k]} onChange={(e) => setD((s) => ({ ...s, [k]: e.target.value }))} /></div>)}</div>
      </section>
      <Button size="lg" disabled={!sel || !cob || enviando} onClick={reservar}>{enviando ? 'Reservando…' : 'Pedir turno'}</Button>
    </div>
  );
};

export default PruebaPaciente;
