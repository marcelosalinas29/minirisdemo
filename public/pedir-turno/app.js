// Página pública de turnos de NexoImagen. Sin usuario ni clave: habla solo con la función turnos-publicos.
(() => {
const API = 'https://akyqwwqdhfulpfsvuzba.supabase.co/functions/v1/turnos-publicos';
const D = document.getElementById('tu'), B = D.querySelector('.cu'), PIE = D.querySelector('.pi'), NUM = D.querySelector('.nu');
const clave = new URLSearchParams(location.hash.slice(1)).get('prueba') || '';
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
let WA = '5493482607238', EST = [], COB = [], libres = null, pide = 0, ocupado = false;
const cero = () => ({ p: 0, e: [], c: null, m: '', f: null, h: null, k: null, d: {}, r: null });
let s = cero();
const h = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const larga = (f) => { const d = new Date(f + 'T12:00'); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MES[d.getMonth()]}`; };
const est = (id) => EST.find((e) => e.id === id), nombre = (e) => e.grupo === 'Doppler' ? 'Doppler de ' + e.etiqueta.toLowerCase() : e.etiqueta;
const nom = () => s.e.map((i) => nombre(est(i))).join(' y ');
const wa = (t) => `https://wa.me/${WA}?text=${encodeURIComponent(t)}`;
const min = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
// d = se confirma solo, r = lo revisa la secretaría, x = sin convenio
const tipo = () => { const c = COB.find((x) => x.nombre === s.c); return c.autorizacion === 'sin_convenio' ? 'x' : c.autorizacion === 'no' || (c.autorizacion === 'algunos' && !c.estudios_autorizan.some((i) => s.e.includes(i))) ? 'd' : 'r'; };

async function api(accion, datos) {
  let r, j;
  try { r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accion, clave, ...datos }) }); j = await r.json(); }
  catch { throw new Error('No hay conexión. Revisá internet y probá de nuevo.'); }
  if (!r.ok) throw Object.assign(new Error(j.error), { estado: r.status, j });
  return j;
}
async function buscar() {
  const yo = ++pide; libres = null;
  try { const j = await api('horarios', { estudios: s.e }); if (yo !== pide) return; libres = j.libres; }
  catch (e) { if (yo !== pide) return; libres = { error: e.message }; }
  if (s.p === 2) ve();
}
const PASOS = [
  { t: '¿Qué estudio te pidieron?', v: () => `<p class="ay">Podés elegir más de uno.</p>` + [...new Set(EST.map((e) => e.grupo))].map((g) => `<fieldset><legend>${h(g)}</legend><div class="ch">${EST.filter((e) => e.grupo === g).map((e) => `<button type="button" data-es="${e.id}" aria-pressed="${s.e.includes(e.id)}">${h(e.etiqueta)}</button>`).join('')}</div></fieldset>`).join('') + `<div class="ot"><p><b>Tomografía</b> se hace en Sanatorio Norte, en Avellaneda.</p><a class="li" target="_blank" rel="noopener" href="https://wa.me/5493482711667?text=${encodeURIComponent('Hola, quiero pedir un turno de Tomografía.')}">Pedir Tomografía por WhatsApp</a><p>¿Es una punción o no entendés la orden? Mandanos una foto y te ayudamos.</p><a class="li" target="_blank" rel="noopener" href="${wa('Hola, les mando una foto de mi orden para pedir un turno.')}">Mandar la orden por WhatsApp</a><p>Si es una urgencia, no esperes un turno: andá a la guardia.</p></div>`, ok: () => s.e.length },
  { t: '¿Con qué cobertura venís?', v: () => `<div class="ch gr">${COB.map((c) => `<button type="button" data-co="${h(c.nombre)}" aria-pressed="${s.c === c.nombre}">${h(c.nombre)}</button>`).join('')}</div>` + (s.c ? `<p class="nota" role="status">${{ d: s.c === 'Particular' ? 'No hace falta orden médica. Tu turno se confirma en el momento.' : `Con ${h(s.c)} tu turno se confirma en el momento.`, r: 'Te guardamos el horario ahora. La secretaría revisa si hace falta autorización y te avisa.', x: `No tenemos convenio con ${h(s.c)}. Si querés, podés atenderte de forma particular.` }[tipo()]}</p>` : '') + `<p class="ot">¿No está la tuya? <a class="li" target="_blank" rel="noopener" href="${wa('Hola, quiero un turno y mi cobertura no está en la lista.')}">Escribinos por WhatsApp</a></p>`, ok: () => s.c },
  { t: '¿Con quién y cuándo?', v() {
    if (!libres) return '<p class="car">Buscando horarios libres…</p>';
    if (libres.error) return `<p class="er">${h(libres.error)}</p><button type="button" class="li" data-re>Probar de nuevo</button>`;
    if (!libres.length) return `<p>No quedan horarios libres por ahora.</p><a class="li" target="_blank" rel="noopener" href="${wa('Hola, quiero un turno y no encontré horarios libres.')}">Pedir por WhatsApp</a>`;
    const med = [...new Map(libres.map((l) => [l.doctor_id, l.medico]))], l = libres.filter((x) => !s.m || x.doctor_id === s.m), fs = [...new Set(l.map((x) => x.fecha))];
    if (!fs.includes(s.f)) { s.f = fs[0]; s.h = null; }
    const hs = l.filter((x) => x.fecha === s.f);
    return (s.av ? `<p class="er" role="alert">${h(s.av)}</p>` : '') + (med.length > 1 ? `<div class="ch gr" role="group" aria-label="Médico">${[['', 'Cualquiera'], ...med].map(([k, n]) => `<button type="button" data-me="${k}" aria-pressed="${s.m === k}">${h(n)}</button>`).join('')}</div>` : '')
      + `<div class="di" role="group" aria-label="Día">${fs.map((f) => { const d = new Date(f + 'T12:00'); return `<button type="button" data-di="${f}" aria-pressed="${f === s.f}"><span>${DIAS[d.getDay()].slice(0, 3)}</span><b>${d.getDate()}</b><span>${MES[d.getMonth()].slice(0, 3)}</span></button>`; }).join('')}</div>`
      + (s.e.some((i) => /sin comer/.test(est(i).preparacion)) ? '<p class="nota">Este estudio lleva ayuno: te va a resultar más cómodo a la mañana.</p>' : '')
      + [['Mañana', (t) => t < 780], ['Tarde', (t) => t >= 780]].map(([n, q]) => { const y = hs.filter((x) => q(min(x.hora))); return y.length ? `<h3>${n}</h3><div class="ho">${y.map((x) => `<button type="button" data-ho="${x.hora}" data-k="${x.doctor_id}" aria-pressed="${s.h === x.hora && s.k === x.doctor_id}">${x.hora}</button>`).join('')}</div>` : ''; }).join('')
      + (s.h ? `<p class="nota" role="status">Te atiende ${h(med.find((m) => m[0] === s.k)[1])}.</p>` : ''); }, ok: () => Array.isArray(libres) && s.h },
  { t: '¿A nombre de quién?', v() { const i = (k, n, x = '') => `<label>${n}<input name="${k}" value="${h(s.d[k])}" ${x} required></label>`; return `<form id="fo" class="fo" novalidate>${i('ap', 'Apellido', 'autocomplete="family-name" maxlength="60"')}${i('no', 'Nombres', 'autocomplete="given-name" maxlength="60"')}${i('dni', 'DNI, sin puntos', 'inputmode="numeric" maxlength="10"')}${i('na', 'Fecha de nacimiento', 'placeholder="dd/mm/aaaa" inputmode="numeric" maxlength="10"')}${i('te', 'Celular con característica', 'type="tel" autocomplete="tel-national" placeholder="3482 000000"')}</form><p class="ay">Usamos estos datos solo para tu turno.</p><p class="er" role="alert"></p>`; }, ok: () => !ocupado },
  { t: '', v() { const r = s.r, si = r.confirmado, t = `${larga(r.fecha)}, ${r.hora} h`; return `<div class="fin"><h2>${si ? 'Tu turno está confirmado.' : 'Te guardamos el horario.'}</h2><p class="gd">${t}</p><p>${h(nom())}, con ${h(r.medico)}. DMR, Rivadavia 465, Reconquista.</p>${si ? '' : '<p class="nota">La secretaría revisa tu cobertura y te confirma. Si nos mandás una foto de la orden, vamos más rápido.</p>'}<h3>Antes de venir</h3><ul>${r.preparacion.map((p) => `<li>${h(p)}</li>`).join('')}<li>Traé: ${h(r.trae)}.</li></ul><p><a class="li" target="_blank" rel="noopener" href="${wa(si ? `Hola, saqué un turno por la página: ${nom()}, ${t}, a nombre de ${s.d.ap} ${s.d.no}.` : `Hola, pedí un turno por la página: ${nom()}, ${t}, a nombre de ${s.d.ap} ${s.d.no}. Les mando la orden.`)}">${si ? 'Escribirnos por WhatsApp' : 'Mandar la orden por WhatsApp'}</a></p><p class="ay">Guardá una captura de esta pantalla.</p></div>`; }, ok: () => 1 },
];
function ve(foco) { const P = PASOS[s.p]; NUM.textContent = s.p < 4 ? `Paso ${s.p + 1} de 4` : ''; B.innerHTML = (P.t ? `<h2 tabindex="-1">${P.t}</h2>` : '') + P.v(); pie(); if (foco) { B.scrollTop = 0; const t = B.querySelector('h2'); t.tabIndex = -1; t.focus({ preventScroll: true }); } }
function pie() { const x = [s.e.length ? nom() : '', s.p > 0 && s.c ? s.c : '', s.p > 1 && s.h ? `${larga(s.f)}, ${s.h}` : ''].filter(Boolean).join(', '); PIE.innerHTML = s.p < 4 ? `<p>${h(x)}</p>${s.p ? `<button type="button" class="at" data-at ${ocupado ? 'disabled' : ''}>Volver</button>` : ''}<button type="button" class="bt" data-se ${PASOS[s.p].ok() ? '' : 'disabled'}>${s.p === 3 ? (ocupado ? 'Guardando…' : tipo() === 'r' ? 'Guardar mi horario' : 'Confirmar turno') : 'Seguir'}</button>` : '<p></p><button type="button" class="bt" data-ot>Pedir otro turno</button>'; }
function lee() { const f = document.getElementById('fo'); if (f) for (const i of f.elements) s.d[i.name] = i.value.trim(); }
function nac() { const q = (s.d.na || '').match(/^(\d{1,2})[/\-. ](\d{1,2})[/\-. ](\d{4})$/); if (!q) return null; const f = new Date(q[3], q[2] - 1, q[1]); return f.getDate() == q[1] && f <= new Date() && q[3] >= 1900 ? `${q[3]}-${q[2].padStart(2, '0')}-${q[1].padStart(2, '0')}` : null; }
function mal() { const d = s.d; if (!d.ap) return ['ap', 'Completá el apellido.']; if (!d.no) return ['no', 'Completá los nombres.']; if (!/^\d{7,8}$/.test(d.dni.replace(/\D/g, ''))) return ['dni', 'Revisá el DNI: tiene que tener 7 u 8 números.']; if (!nac()) return ['na', 'Revisá la fecha de nacimiento. Ejemplo: 05/03/1988.']; if (!/^\d{10}$/.test(d.te.replace(/\D/g, '').replace(/^549?/, '').replace(/^0/, ''))) return ['te', 'Escribí el celular con característica, sin 0 ni 15. Ejemplo: 3482 123456.']; }
function error(m, campo) { B.querySelector('.er').textContent = m; const i = campo && B.querySelector(`[name=${campo}]`); if (i) { i.setAttribute('aria-invalid', 'true'); i.focus(); } }
async function reservar() {
  lee(); B.querySelectorAll('[aria-invalid]').forEach((i) => i.removeAttribute('aria-invalid')); const m = mal(); if (m) return error(m[1], m[0]);
  ocupado = true; error(''); pie();
  try { s.r = await api('reservar', { estudios: s.e, doctor: s.k, fecha: s.f, hora: s.h, cobertura: s.c, apellido: s.d.ap, nombres: s.d.no, dni: s.d.dni, nacimiento: nac(), telefono: s.d.te }); ocupado = false; s.p = 4; ve(1); }
  catch (e) { ocupado = false; if (/ya no está libre/.test(e.message)) { s.h = null; s.p = 2; s.av = e.message; buscar(); ve(1); } else { pie(); error(e.message); } }
}
D.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || ocupado) return; const a = b.dataset, y = B.scrollTop, x = B.querySelector('.di')?.scrollLeft;
  if ('ot' in a) { s = cero(); return ve(1); } if ('at' in a) { lee(); s.p--; return ve(1); } if ('re' in a) { buscar(); return ve(); }
  if ('se' in a) { if (s.p === 3) return void reservar(); s.p++; if (s.p === 2) buscar(); return ve(1); }
  if (a.es) { s.e = s.e.includes(a.es) ? s.e.filter((i) => i !== a.es) : [...s.e, a.es]; s.h = null; } else if (a.co) s.c = a.co; else if ('me' in a) { s.m = a.me; s.h = null; } else if (a.di) { s.f = a.di; s.h = null; } else if (a.ho) { s.h = a.ho; s.k = a.k; s.av = ''; } else return;
  const sel = Object.entries(a).map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`).join(''); ve(); B.scrollTop = y; const n = B.querySelector('.di'); if (n) n.scrollLeft = x || 0; B.querySelector(sel)?.focus({ preventScroll: true });
});
D.addEventListener('submit', (e) => { e.preventDefault(); if (!ocupado) void reservar(); });
api('catalogo').then((j) => { EST = j.estudios; COB = j.coberturas; WA = j.whatsapp; D.querySelector('.av').hidden = !j.prueba; const id = new URLSearchParams(location.search).get('estudio'); if (est(id)) s.e = [id]; ve(); })
  .catch((e) => { if (e.j?.whatsapp) WA = e.j.whatsapp; B.innerHTML = `<h2>${e.estado === 403 ? 'Los turnos online abren pronto.' : 'No pudimos cargar los turnos.'}</h2><p>${e.estado === 403 ? 'Mientras tanto, te damos el turno por WhatsApp.' : h(e.message)}</p><p><a class="li" target="_blank" rel="noopener" href="${wa('Hola, quiero pedir un turno.')}">Pedir turno por WhatsApp</a></p>`; });
})();
