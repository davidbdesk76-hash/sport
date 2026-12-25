import React, { useState } from "react";
import { createPortal } from "react-dom";
import { LIBRARY, EXTRA_SESSIONS, EQUIPMENT_LABEL, equipmentOf, categoryOf, plainText } from "./library.js";

// ---------- Fenêtres "Changer de séance" et "Changer l'exercice" ----------

export const SHEET_CSS = `
.sw-back{--bg:#111417;--surface:#1C2024;--surface-raised:#262B30;--accent:#F37121;--accent-dark:#C2560F;--success:#4ADE94;--superset:#E5484D;--text:#F5F6F3;--text-muted:#8B9199;position:fixed;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center;z-index:70}
.sw-sheet{width:min(100%,640px);max-height:88vh;overflow-y:auto;overflow-x:hidden;background:var(--surface);border-radius:20px 20px 0 0;padding:18px max(16px,env(safe-area-inset-right)) calc(18px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));box-sizing:border-box;font-family:Inter,sans-serif;color:var(--text)}
.sw-sheet *{box-sizing:border-box;min-width:0}
.sw-sheet h2{font-size:19px;margin:0 0 2px;font-weight:700}
.sw-sheet .sw-sub{color:var(--text-muted);font-size:13px;margin:0 0 12px;line-height:1.4}
.sw-lab{font-size:12px;font-weight:700;color:var(--text-muted);margin:14px 0 6px}
.sw-opt{display:block;width:100%;text-align:left;background:var(--bg);border:1.5px solid transparent;border-radius:14px;padding:12px 14px;margin-bottom:8px;cursor:pointer;color:var(--text);font-family:Inter}
.sw-opt.cur{border-color:var(--surface-raised)}
.sw-opt b{font-size:15px}
.sw-opt em{font-style:normal;font-size:11px;font-weight:700;color:var(--accent);margin-left:6px}
.sw-opt span{display:block;font-size:12px;color:var(--text-muted);margin-top:3px;line-height:1.4}
.sw-cancel{width:100%;height:46px;border:0;border-radius:12px;background:var(--surface-raised);color:var(--text);font-weight:700;font-family:Inter;font-size:14px;margin-top:10px;cursor:pointer}
.sw-q{width:100%;height:46px;border:1px solid var(--surface-raised);border-radius:12px;background-color:var(--bg);color:var(--text);padding:0 12px 0 38px;font-size:16px;font-family:Inter;margin-bottom:10px;outline:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%238B9199' stroke-width='2.4' stroke-linecap='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='M20 20l-4-4'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:12px 50%}
.sw-q:focus{border-color:var(--accent)}
.sw-cats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:0 0 14px}
.sw-cats button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-height:52px;padding:6px 2px;border-radius:12px;border:1px solid var(--surface-raised);background:var(--bg);color:var(--text);cursor:pointer;font-family:Inter}
.sw-cats b{font-size:12.5px;line-height:1.15}
.sw-cats small{font-size:10.5px;color:var(--text-muted)}
.sw-cats button.on{background:rgba(243,113,33,.14);border-color:var(--accent)}
.sw-cats button.on b{color:var(--accent)}
.sw-xh{display:flex;justify-content:space-between;align-items:baseline;font-size:12px;color:var(--text-muted);margin:0 2px 8px}
.sw-xh b{color:var(--text);font-size:14px}
.sw-xl{display:grid;gap:6px}
.sw-xl button{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:12px;align-items:center;text-align:left;border:1px solid transparent;border-radius:12px;background:var(--bg);color:var(--text);padding:9px 12px 9px 9px;cursor:pointer;font-family:Inter}
.sw-xl .eq{width:40px;height:40px;border-radius:10px;background:var(--surface-raised);display:flex;align-items:center;justify-content:center;color:var(--accent)}
.sw-xl .nm{display:block;font-size:14px;font-weight:600;line-height:1.25}
.sw-xl .mt{display:block;font-size:11.5px;color:var(--text-muted);margin-top:2px}
.sw-xl .mt i{font-style:normal;color:var(--success)}
.sw-xl .go{color:var(--text-muted);display:flex;font-size:11px;font-weight:700}
.sw-xl button.cur{border-color:var(--accent);background:rgba(243,113,33,.08)}
.sw-xl button.cur .go{color:var(--accent)}
`;

export function EquipIcon({ type, size = 22 }) {
  const p = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" };
  if (type === "barre") return <svg {...p}><path d="M2 12h20" /><rect x="4.5" y="7.5" width="3" height="9" rx="1" /><rect x="16.5" y="7.5" width="3" height="9" rx="1" /></svg>;
  if (type === "halteres") return <svg {...p}><path d="M8 12h8" /><rect x="3" y="8" width="5" height="8" rx="1.5" /><rect x="16" y="8" width="5" height="8" rx="1.5" /></svg>;
  if (type === "poulie") return <svg {...p}><circle cx="12" cy="5" r="2.5" /><path d="M12 7.5V17" /><path d="M8 17h8l-1 4H9z" /></svg>;
  if (type === "machine") return <svg {...p}><path d="M5 21V3h4v18M5 8h4" /><rect x="12" y="10" width="7" height="4" rx="1" /><path d="M9 12h3" /></svg>;
  if (type === "cardio") return <svg {...p}><path d="M3 12h4l2-5 4 10 2-5h6" /></svg>;
  return <svg {...p}><circle cx="12" cy="4.5" r="2" /><path d="M12 7v7M7 10l5-2 5 2M9 21l3-7 3 7" /></svg>;
}

export function SwapIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 3l4 4-4 4" /><path d="M3 7h18" /><path d="M7 21l-4-4 4-4" /><path d="M21 17H3" />
    </svg>
  );
}

function Backdrop({ onClose, children, label }) {
  return createPortal(
    <div className="sw-back" onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label={label}>
      <style>{SHEET_CSS}</style>
      <div className="sw-sheet modal-pop">{children}</div>
    </div>,
    document.body
  );
}

// Liste des séances possibles : séances en plus + autres séances de la semaine.
export function SessionSwapSheet({ weekday, when = "aujourd'hui", plannedGroup, currentId, program, onPick, onClose }) {
  const shortList = (names) => names.map((n) => n.replace(/\s*\(.*\)/, "")).join(", ");
  const week = program.filter((b) => b.exercises && b.exercises.length);
  return (
    <Backdrop onClose={onClose} label="Changer la séance">
      <h2>{plannedGroup === "Repos" ? "Choisir une séance" : "Changer la séance"}</h2>
      <p className="sw-sub">
        Juste pour {when}. La semaine suivante, {plannedGroup === "Repos" ? "ton jour de repos revient tout seul" : `ta séance ${plannedGroup} revient toute seule`}.
      </p>
      <div className="sw-lab">Séances en plus</div>
      {EXTRA_SESSIONS.map((s) => (
        <button key={s.id} className={"sw-opt" + (currentId === s.id ? " cur" : "")} onClick={() => onPick(s.id)}>
          <b>{s.group}</b>{currentId === s.id && <em>en cours</em>}
          <span>{shortList(s.names)}</span>
        </button>
      ))}
      <div className="sw-lab">Les séances de ta semaine</div>
      {week.map((b) => (
        <button key={b.id} className={"sw-opt" + (currentId === b.id ? " cur" : "")} onClick={() => onPick(b.id)}>
          <b>{b.group}</b><em>{b.weekday}</em>{currentId === b.id && <em>en cours</em>}
          <span>{shortList(b.exercises.map((e) => e.name))}</span>
        </button>
      ))}
      <button className="sw-cancel" onClick={onClose}>Annuler</button>
    </Backdrop>
  );
}

// Choix d'un exercice par muscle, avec recherche.
export function ExerciseSwapSheet({ current, when = "aujourd'hui", lastFor, onPick, onClose }) {
  const [cat, setCat] = useState(categoryOf(current.name));
  const [q, setQ] = useState("");
  const query = plainText(q.trim());
  const names = query ? [...new Set(Object.values(LIBRARY).flat())].filter((n) => plainText(n).includes(query)) : LIBRARY[cat];
  const curKey = plainText(current.name).replace(/\s*\(.*\)/, "");
  return (
    <Backdrop onClose={onClose} label="Changer l'exercice">
      <h2>Changer l'exercice</h2>
      <p className="sw-sub">À la place de « {current.name} », juste pour {when}.</p>
      <input className="sw-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un exercice" aria-label="Rechercher un exercice" autoComplete="off" />
      <div className="sw-cats" role="group" aria-label="Muscle">
        {Object.keys(LIBRARY).map((c) => (
          <button key={c} className={!query && c === cat ? "on" : ""} aria-pressed={!query && c === cat} onClick={() => { setCat(c); setQ(""); }}>
            <b>{c}</b><small>{LIBRARY[c].length} exos</small>
          </button>
        ))}
      </div>
      <div className="sw-xh">
        <b>{query ? "Résultats" : cat}</b>
        <span>{names.length} exercice{names.length > 1 ? "s" : ""}</span>
      </div>
      <div className="sw-xl">
        {names.map((n) => {
          const eq = equipmentOf(n);
          const isCur = plainText(n).replace(/\s*\(.*\)/, "") === curKey;
          const last = lastFor(n);
          return (
            <button key={n} className={isCur ? "cur" : ""} onClick={() => onPick(n)}>
              <span className="eq"><EquipIcon type={eq} /></span>
              <span>
                <span className="nm">{n}</span>
                <span className="mt">{EQUIPMENT_LABEL[eq]}{last && <> · <i>dernière fois {last}</i></>}</span>
              </span>
              <span className="go">
                {isCur ? "En cours" : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>}
              </span>
            </button>
          );
        })}
        {names.length === 0 && <p className="sw-sub">Aucun exercice trouvé.</p>}
      </div>
      <button className="sw-cancel" onClick={onClose}>Annuler</button>
    </Backdrop>
  );
}
