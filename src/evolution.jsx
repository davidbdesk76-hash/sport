import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { libNameOf } from "./library.js";

// ---------- Évolution : le poids réellement utilisé, séance par séance ----------
// Pour chaque séance : la charge la plus lourde des séries cochées (ex. 59 kg).
// Aucun calcul de volume (kg × reps × séries).

const num = (v) => {
  const n = parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};
const fr = (v) => String(Math.round(v * 10) / 10).replace(".", ",");
const shortDate = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" }).replace(".", "");
const isTimed = (ex) => /\d\s*(min|s)\b/i.test(String(ex.reps || ""));
const mondayOf = (iso) => {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

// Séances d'un exercice, de la plus ancienne à la plus récente :
// [{ date, value, rows }] — value = kg le plus lourd, ou total de reps au poids du corps.
export function exerciseLoadSeries(exId, weightLogs, seriesLogs, timed = false) {
  const byDate = {};
  Object.entries(seriesLogs || {}).forEach(([date, day]) => {
    const rows = (day || {})[exId];
    if (!rows) return;
    const done = rows.filter((r) => r && r.done);
    if (!done.length) return;
    const kg = Math.max(0, ...done.map((r) => num(r.kg)));
    const reps = timed ? 0 : done.reduce((t, r) => t + (/[a-z]/i.test(String(r.reps || "")) ? 0 : num(r.reps)), 0);
    byDate[date] = { date, kg, reps, rows };
  });
  // Poids enregistrés à la main dans la fiche d'un exercice.
  (weightLogs[exId] || []).forEach((h) => {
    if (!(h.weight > 0)) return;
    const cur = byDate[h.date] || { date: h.date, kg: 0, reps: 0, rows: [] };
    cur.kg = Math.max(cur.kg, num(h.weight));
    byDate[h.date] = cur;
  });
  const list = Object.values(byDate).sort((a, b) => (a.date < b.date ? -1 : 1));
  const hasKg = list.some((x) => x.kg > 0);
  if (hasKg) return { mode: "kg", points: list.filter((x) => x.kg > 0).map((x) => ({ date: x.date, value: x.kg, rows: x.rows })) };
  if (!timed && list.some((x) => x.reps > 0)) return { mode: "reps", points: list.filter((x) => x.reps > 0).map((x) => ({ date: x.date, value: x.reps, rows: x.rows })) };
  return { mode: "none", points: [] };
}

const setsText = (rows, mode) =>
  (rows || []).filter((r) => r && r.done && (r.reps || r.kg)).map((r) => (mode === "kg" && r.kg ? `${r.reps || "?"}×${String(r.kg).replace(".", ",")}` : r.reps)).join("  ");

export function summarize(series) {
  const pts = series.points;
  if (!pts.length) return null;
  const now = pts[pts.length - 1].value;
  const prev = pts.length > 1 ? pts[pts.length - 2].value : null;
  const bestBefore = pts.length > 1 ? Math.max(...pts.slice(0, -1).map((p) => p.value)) : null;
  return {
    now,
    delta: prev == null ? 0 : Math.round((now - prev) * 10) / 10,
    first: pts[0].value,
    best: Math.max(...pts.map((p) => p.value)),
    isPR: bestBefore != null && now > bestBefore,
    lastDate: pts[pts.length - 1].date,
    lastRows: pts[pts.length - 1].rows,
  };
}

const CSS = `
.ev *,.ev-sheet *{box-sizing:border-box;min-width:0}
.ev-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:14px}
.ev-tiles div{background:var(--surface);border-radius:12px;padding:12px 8px;text-align:center}
.ev-tiles b{display:block;font:700 18px 'Roboto Mono',monospace;color:var(--accent)}
.ev-tiles span{display:block;font:500 10.5px/1.3 Inter,sans-serif;color:var(--text-muted);margin-top:3px}
.ev-grp{font:700 12px Inter,sans-serif;color:var(--text-muted);margin:16px 2px 6px}
.ev-ex{display:grid;grid-template-columns:42px minmax(0,1fr) auto;gap:12px;align-items:center;width:100%;text-align:left;background:var(--surface);border:1px solid transparent;border-radius:14px;padding:11px 14px 11px 11px;margin-bottom:8px;cursor:pointer;color:var(--text);font-family:Inter,sans-serif}
.ev-ex.pr{border-color:rgba(243,113,33,.5)}
.ev-ex .nm{display:block;font-size:14px;font-weight:600}
.ev-ex .badge{display:inline-block;margin-left:6px;padding:1px 6px;border-radius:6px;background:var(--accent);color:#12161A;font-size:10px;font-weight:700;vertical-align:2px}
.ev-ex small{display:block;font:500 11.5px 'Roboto Mono',monospace;color:var(--text-muted);margin-top:3px;overflow-wrap:anywhere}
.ev-ex .kg{text-align:right}
.ev-ex .kg strong{display:block;font:700 20px 'Roboto Mono',monospace;white-space:nowrap}
.ev-ex .kg em{font:700 11px 'Roboto Mono',monospace;font-style:normal;white-space:nowrap}
.ev-up{color:var(--success)}.ev-down{color:#E5484D}.ev-same{color:var(--text-muted)}
.ev-back{--bg:#111417;--surface:#1C2024;--surface-raised:#262B30;--accent:#F37121;--accent-dark:#C2560F;--success:#4ADE94;--superset:#E5484D;--text:#F5F6F3;--text-muted:#8B9199;position:fixed;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center;z-index:70}
.ev-sheet{width:min(100%,640px);max-height:90vh;overflow-y:auto;overflow-x:hidden;background:var(--surface);border-radius:20px 20px 0 0;padding:18px max(16px,env(safe-area-inset-right)) calc(18px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));box-sizing:border-box;color:var(--text);font-family:Inter,sans-serif}
.ev-sheet h2{font-size:19px;margin:0 0 2px}
.ev-sheet .sub{color:var(--text-muted);font-size:12.5px}
.ev-three{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:14px 0}
.ev-three div{background:var(--surface-raised);border-radius:10px;padding:10px}
.ev-three span{display:block;font-size:10.5px;color:var(--text-muted)}
.ev-three b{font:700 16px 'Roboto Mono',monospace;white-space:nowrap}
.ev-h3{font-size:12px;font-weight:700;color:var(--text-muted);margin:16px 0 6px}
.ev-ses{display:grid;grid-template-columns:58px minmax(0,1fr) auto;gap:8px;align-items:baseline;background:var(--surface-raised);border-radius:8px;padding:8px 10px;margin-bottom:4px}
.ev-ses span:first-child{font-weight:700;color:var(--text-muted);font-size:11.5px}
.ev-ses .sets{font:500 12px 'Roboto Mono',monospace;overflow-wrap:anywhere}
.ev-ses strong{font:700 13px 'Roboto Mono',monospace;white-space:nowrap}
.ev-close{width:100%;height:46px;border:0;border-radius:12px;background:var(--surface-raised);color:var(--text);font:700 14px Inter,sans-serif;margin-top:14px;cursor:pointer}
`;

export function LoadChart({ points, unit }) {
  const ref = useRef(null);
  const [w, setW] = useState(360);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(() => ref.current && setW(ref.current.clientWidth || 360));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  const pts = points.slice(-10);
  const H = 160, P = 28;
  if (pts.length === 0) return <div ref={ref} style={{ fontFamily: "Inter", fontSize: 12, color: "var(--text-muted)" }}>Pas encore de séance enregistrée.</div>;
  const vals = pts.map((p) => p.value);
  const lo = Math.min(...vals), hi = Math.max(...vals), pad = Math.max(1, (hi - lo) * 0.2);
  const x = (i) => (pts.length === 1 ? w / 2 : P + (i * (w - 2 * P)) / (pts.length - 1));
  const y = (v) => 20 + ((hi + pad - v) / (hi - lo + 2 * pad)) * (H - 50);
  const xy = pts.map((p, i) => [x(i), y(p.value)]);
  const showLabel = (i) => pts.length <= 7 || i === pts.length - 1 || i % 2 === 0;
  return (
    <svg ref={ref} viewBox={`0 0 ${w} ${H}`} width="100%" height={H} role="img" aria-label={`Courbe : ${vals.map((v) => fr(v) + unit).join(", ")}`}>
      {[lo, hi].map((v, i) => <line key={i} x1={P} x2={w - P} y1={y(v)} y2={y(v)} stroke="var(--surface-raised)" strokeDasharray="3 4" />)}
      {xy.length > 1 && <path d={`M${xy.map((p) => p.join(",")).join("L")}L${xy[xy.length - 1][0]},${H - 30}L${xy[0][0]},${H - 30}Z`} fill="var(--accent)" fillOpacity="0.12" />}
      {xy.length > 1 && <polyline points={xy.map((p) => p.join(",")).join(" ")} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />}
      {xy.map((p, i) => (
        <g key={i}>
          <circle cx={p[0]} cy={p[1]} r={i === xy.length - 1 ? 5 : 3.5} fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
          <text x={p[0]} y={p[1] - 10} textAnchor="middle" fill={i === xy.length - 1 ? "var(--text)" : "var(--text-muted)"} fontSize="11" fontFamily="Roboto Mono, monospace" fontWeight="700">{fr(vals[i])}</text>
          {showLabel(i) && <text x={p[0]} y={H - 10} textAnchor="middle" fill="var(--text-muted)" fontSize="10" fontFamily="Inter">{shortDate(pts[i].date)}</text>}
        </g>
      ))}
    </svg>
  );
}

function DetailSheet({ item, onClose }) {
  const { ex, series, sum } = item;
  const unit = series.mode === "kg" ? " kg" : " reps";
  return createPortal(
    <div className="ev-back" onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label={ex.name}>
      <div className="ev-sheet modal-pop">
        <h2>{ex.name}</h2>
        <div className="sub">{series.mode === "kg" ? "Charge de travail : la plus lourde de chaque séance" : "Au poids du corps : total de reps de la séance"}</div>
        <div className="ev-three">
          <div><span>Dernière séance</span><b>{fr(sum.now)}{unit}</b></div>
          <div><span>Record</span><b>{fr(sum.best)}{unit}</b></div>
          <div><span>Depuis le début</span><b>{sum.now - sum.first > 0 ? "+" : ""}{fr(sum.now - sum.first)}{unit}</b></div>
        </div>
        <LoadChart points={series.points} unit={unit} />
        <div className="ev-h3">Séances précédentes</div>
        {[...series.points].reverse().slice(0, 12).map((p) => (
          <div className="ev-ses" key={p.date}>
            <span>{shortDate(p.date)}</span>
            <span className="sets">{setsText(p.rows, series.mode) || "poids enregistré"}</span>
            <strong>{fr(p.value)}{unit}</strong>
          </div>
        ))}
        <button className="ev-close" onClick={onClose}>Fermer</button>
      </div>
      <style>{CSS}</style>
    </div>,
    document.body
  );
}

export default function EvolutionScreen({ program, weightLogs, seriesLogs, renderThumb, renderShare }) {
  const [open, setOpen] = useState(null);
  const seen = new Set();
  const groups = [];
  program.forEach((block) => {
    const items = [];
    block.exercises.forEach((ex) => {
      if (seen.has(ex.id)) return;
      seen.add(ex.id);
      const series = exerciseLoadSeries(ex.id, weightLogs, seriesLogs, isTimed(ex));
      const sum = summarize(series);
      if (sum) items.push({ ex, block, series, sum });
    });
    if (items.length) groups.push({ label: `${block.weekday} · ${block.group}`, items });
  });
  // Exercices faits en remplacement (bibliothèque), hors programme.
  const extraIds = new Set();
  Object.values(seriesLogs || {}).forEach((day) => Object.keys(day || {}).forEach((id) => !seen.has(id) && extraIds.add(id)));
  const extras = [];
  extraIds.forEach((id) => {
    const name = libNameOf(id);
    if (!name) return;
    const ex = { id, name, reps: "" };
    const series = exerciseLoadSeries(id, weightLogs, seriesLogs, false);
    const sum = summarize(series);
    if (sum) extras.push({ ex, block: { group: "" }, series, sum });
  });
  if (extras.length) groups.push({ label: "Autres exercices", items: extras });

  const all = groups.flatMap((g) => g.items);
  const prCount = all.filter((x) => x.sum.isPR).length;
  const upCount = all.filter((x) => x.sum.delta > 0).length;
  const weeks = new Set();
  Object.entries(seriesLogs || {}).forEach(([date, day]) => {
    if (Object.values(day || {}).some((rows) => (rows || []).some((r) => r && r.done))) weeks.add(mondayOf(date));
  });

  if (!all.length) {
    return (
      <div style={{ background: "var(--surface)", borderRadius: 14, padding: "34px 18px", textAlign: "center", fontFamily: "Inter", fontSize: 13.5, color: "var(--text-muted)" }}>
        Pas encore de séance enregistrée. Coche tes séries avec le poids utilisé dans ta séance du jour : elles apparaîtront ici.
      </div>
    );
  }

  return (
    <div className="ev">
      <style>{CSS}</style>
      <div className="ev-tiles">
        <div><b>{prCount}</b><span>{prCount > 1 ? "records battus" : "record battu"}</span></div>
        <div><b>{upCount}</b><span>{upCount > 1 ? "exercices en progrès" : "exercice en progrès"}</span></div>
        <div><b>{weeks.size}</b><span>{weeks.size > 1 ? "semaines suivies" : "semaine suivie"}</span></div>
      </div>
      {renderShare && renderShare({ prCount, upCount, weeks: weeks.size })}
      {groups.map((g) => (
        <div key={g.label}>
          <div className="ev-grp">{g.label}</div>
          {g.items.map((it) => {
            const { sum, series } = it;
            const unit = series.mode === "kg" ? " kg" : " reps";
            const cls = sum.delta > 0 ? "ev-up" : sum.delta < 0 ? "ev-down" : "ev-same";
            const dTxt = sum.delta > 0 ? `▲ +${fr(sum.delta)}${unit}` : sum.delta < 0 ? `▼ ${fr(sum.delta)}${unit}` : series.points.length > 1 ? (series.mode === "kg" ? "= même charge" : "= pareil") : "1re séance";
            return (
              <button key={it.ex.id} className={"ev-ex" + (sum.isPR ? " pr" : "")} onClick={() => setOpen(it)}>
                <span>{renderThumb ? renderThumb(it) : null}</span>
                <span>
                  <span className="nm">{it.ex.name}{sum.isPR && <span className="badge">Record</span>}</span>
                  <small>{shortDate(sum.lastDate)} : {setsText(sum.lastRows, series.mode) || "poids enregistré"}</small>
                </span>
                <span className="kg">
                  <strong>{series.mode === "kg" ? `${fr(sum.now)} kg` : `${fr(sum.now)} reps`}</strong>
                  <em className={cls}>{dTxt}</em>
                </span>
              </button>
            );
          })}
        </div>
      ))}
      {open && <DetailSheet item={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
