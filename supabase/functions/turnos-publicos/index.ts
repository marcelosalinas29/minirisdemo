// Puerta pública de turnos de NexoImagen. El paciente no inicia sesión.
// Entrega solo catálogo y horas libres, y recibe pedidos. Nunca devuelve datos de otros pacientes ni de una ficha.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(Deno.env.get("SUPABASE_URL")!, KEY, { auth: { autoRefreshToken: false, persistSession: false } });
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const txt = (v: unknown, max = 80) => (typeof v === "string" ? v.slice(0, max) : "");

async function huella(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "sin-ip";
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + KEY));
  return Array.from(new Uint8Array(h)).slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function permitido(quien: string, accion: string, max: number, minutos: number) {
  const { data, error } = await db.rpc("web_intento_ok", { _huella: quien, _accion: accion, _max: max, _minutos: minutos });
  if (error) throw error;
  return data === true;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  try {
    const crudo = await req.text();
    if (crudo.length > 4000) return json({ error: "Pedido demasiado largo." }, 413);
    let b: Record<string, unknown>;
    try { b = JSON.parse(crudo); } catch { return json({ error: "Pedido no válido." }, 400); }
    if (!b || typeof b !== "object") return json({ error: "Pedido no válido." }, 400);

    const quien = await huella(req);
    if (!(await permitido(quien, "consulta", 120, 10))) return json({ error: "Hiciste muchas consultas seguidas. Probá en unos minutos." }, 429);

    const { data: cfg, error: e0 } = await db.from("web_config").select("abierto, clave, whatsapp").single();
    if (e0) throw e0;
    if (!cfg.abierto && txt(b.clave) !== cfg.clave) return json({ error: "cerrado", whatsapp: cfg.whatsapp }, 403);

    if (b.accion === "catalogo") {
      const [e, c] = await Promise.all([
        db.from("estudios_web").select("id, grupo, etiqueta, preparacion").eq("activo", true).order("orden"),
        db.from("coberturas").select("nombre, autorizacion, estudios_autorizan, trae").eq("activo", true).order("nombre"),
      ]);
      if (e.error || c.error) throw e.error ?? c.error;
      return json({ estudios: e.data, coberturas: c.data, whatsapp: cfg.whatsapp, prueba: !cfg.abierto });
    }

    const estudios = Array.isArray(b.estudios) ? [...new Set(b.estudios.filter((x) => typeof x === "string" && /^[a-z]{2,12}$/.test(x)))] as string[] : [];
    if (estudios.length === 0 || estudios.length > 6) return json({ error: "Elegí el estudio." }, 400);

    if (b.accion === "horarios") {
      const libres: { fecha: string; hora: string; doctor_id: string; medico: string }[] = [];
      const hoy = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Argentina/Buenos_Aires" }));
      for (let i = 0; i < 9; i++) {
        const d = new Date(Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1 + i * 10));
        const { data, error } = await db.rpc("web_horarios", { _estudios: estudios, _desde: d.toISOString().slice(0, 10), _dias: 10 });
        if (error) { if (error.code === "P0001") return json({ error: error.message }, 400); throw error; }
        libres.push(...(data ?? []));
        if (new Set(libres.map((l) => l.fecha)).size >= 12) break;
      }
      return json({ libres });
    }

    if (b.accion === "reservar") {
      if (!(await permitido(quien, "reserva", cfg.abierto ? 6 : 40, 60)) || !(await permitido("todos", "reserva", 60, 60)))
        return json({ error: "Hay muchos pedidos en este momento. Escribinos por WhatsApp y te damos el turno." }, 429);
      const fecha = txt(b.fecha), nac = txt(b.nacimiento), doctor = txt(b.doctor);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^\d{2}:\d{2}$/.test(txt(b.hora)) || !/^[0-9a-f-]{36}$/.test(doctor)) return json({ error: "Elegí día y hora." }, 400);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(nac)) return json({ error: "Revisá la fecha de nacimiento." }, 400);
      const { data, error } = await db.rpc("web_reservar", {
        _estudios: estudios, _doctor: doctor, _fecha: fecha, _hora: txt(b.hora), _cobertura: txt(b.cobertura),
        _apellido: txt(b.apellido), _nombres: txt(b.nombres), _dni: txt(b.dni), _nacimiento: nac, _telefono: txt(b.telefono), _origen: "web",
      });
      if (error) { if (error.code === "P0001") return json({ error: error.message }, 409); throw error; }
      const { id: _id, ...publico } = data;
      return json(publico);
    }
    return json({ error: "Pedido no válido." }, 400);
  } catch (e) {
    console.error("turnos-publicos", (e as { message?: string })?.message);
    return json({ error: "No pudimos completar el pedido. Probá de nuevo o escribinos por WhatsApp." }, 500);
  }
});
