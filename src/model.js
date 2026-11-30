export const profiles = {
  close: { name: 'Nah betrachtet · Flyer / Karte', target: 300, minimum: 180 },
  poster: { name: 'Poster · etwa 1 m Abstand', target: 150, minimum: 100 },
  banner: { name: 'Plane · ab etwa 2–3 m Abstand', target: 100, minimum: 60 },
};
export function fitImage(pw, ph, w, h, mode = 'contain') {
  const scale = (mode === 'cover' ? Math.max : Math.min)(w / pw, h / ph);
  return { x: (w - pw * scale) / 2, y: (h - ph * scale) / 2, w: pw * scale, h: ph * scale };
}
export function effectivePpi(item) {
  return Math.min(item.pw * 25.4 / item.w, item.ph * 25.4 / item.h);
}
export function quality(item, profile) {
  if (item.type === 'text' || item.type === 'shape') return { level: 'good', label: 'Vektor · frei skalierbar' };
  const ppi = effectivePpi(item), p = profiles[profile];
  if (item.vector) return { level: 'warn', ppi, label: 'Vektorisiert · Details visuell prüfen' };
  return { ppi, level: ppi >= p.target ? 'good' : ppi >= p.minimum ? 'warn' : 'bad', label: ppi >= p.target ? 'Auflösung ausreichend' : ppi >= p.minimum ? 'Bedingt geeignet' : 'Auflösung zu gering' };
}
export function exportSize(doc, ppi) {
  const w = Math.round(doc.w / 25.4 * ppi), h = Math.round(doc.h / 25.4 * ppi);
  return { w, h, safe: w > 0 && h > 0 && w <= 16000 && h <= 16000 && w * h <= 32000000 };
}
export const esc = (s) => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function validateProject(v, fontIds) {
  const finite = (n, min, max) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
  const color = c => /^#[0-9a-f]{6}$/i.test(c);
  if (!v || v.version !== 1 || !v.doc || !Array.isArray(v.items) || v.items.length > 80) throw Error('Keine gültige Print-Studio-Projektdatei (Version 1).');
  if (!finite(v.doc.w, 10, 5000) || !finite(v.doc.h, 10, 5000) || !Object.hasOwn(profiles,v.doc.profile) || !color(v.doc.background) || typeof v.doc.transparent !== 'boolean' || typeof v.doc.name !== 'string' || v.doc.name.length>80) throw Error('Ungültiges Druckformat.');
  const ids = new Set();
  for (const i of v.items) {
    if (typeof i.id !== 'string' || ids.has(i.id) || !['image','text','shape'].includes(i.type) || !finite(i.x,-20000,20000) || !finite(i.y,-20000,20000) || typeof i.name !== 'string' || i.name.length>200) throw Error('Ungültiges Element.');
    ids.add(i.id);
    if (i.type === 'text') {
      if (typeof i.text !== 'string' || i.text.length > 2000 || !fontIds.includes(i.font) || !finite(i.size, 1, 1500) || !color(i.color)) throw Error('Ungültiger Text oder unbekannte Schrift.');
    } else {
      if (!finite(i.w,0.1,20000) || !finite(i.h,0.1,20000)) throw Error('Ungültige Elementgröße.');
      if (i.type === 'shape' && !color(i.color)) throw Error('Ungültige Farbe.');
      if (i.type === 'image') {
        if (!finite(i.pw,1,16000) || !finite(i.ph,1,16000) || i.pw*i.ph>40000000 || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(i.src)) throw Error('Ungültige Bilddaten.');
        // Imported trace data is only inert SVG path geometry, never arbitrary markup.
        if (i.vector && (!finite(i.vector.w,1,16000) || !finite(i.vector.h,1,16000) || !Array.isArray(i.vector.paths) || i.vector.paths.length>100000 || i.vector.paths.some(p => typeof p.d!=='string' || p.d.length>2000000 || !/^[MmLlHhVvCcSsQqTtAaZz\d\s.,+eE-]+$/.test(p.d) || !/^rgb\(\d{1,3},\d{1,3},\d{1,3}\)$/.test(p.fill) || !finite(p.opacity,0,1)))) throw Error('Ungültige Vektordaten.');
      }
    }
  }
  return v;
}
