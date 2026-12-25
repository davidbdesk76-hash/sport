import React, { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";

// ======================================================================
// Onglet Corps : objectif, mesures, masse grasse (US Navy), protéines,
// repas avec compteur de calories, et bilan du jour (compteur de Forge).
// Tout reste sur le téléphone (localStorage).
// ======================================================================

const KEY_BODY = "body:v1"; // { goal, sex, height, age, entries: [{ date, weight, waist, neck, hip }] }
const KEY_MEALS = "meals:v1"; // { "2026-12-25": [[item], [item], [item], [item]] } item = { name, k, p, g, l, q }
const KEY_TAB = "corps-tab:v1";

const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const num = (v) => { const n = parseFloat(String(v ?? "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const fr1 = (v) => (Math.round(v * 10) / 10).toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const int = (v) => Math.round(v).toLocaleString("fr-FR");
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const today = () => iso(new Date());
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return iso(d); };
const shortDate = (s) => new Date(s + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" }).replace(".", "");
const plain = (t) => String(t || "").toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export const GOALS = {
  bulk: {
    label: "Prise de masse", short: "prise de masse", perKg: 1.8, adj: 300, zone: [200, 400],
    desc: "Prendre du muscle, avec un léger surplus de calories.",
    kcal: "Mange environ 200 à 400 kcal de plus que ce que tu dépenses.",
    why: "1,8 g par kilo suffisent pour construire du muscle avec un léger surplus.",
    inz: "Dans la zone : léger surplus pour construire du muscle", lo: "Pas assez mangé pour prendre du muscle : ajoute une collation", hi: "Surplus trop fort : tu risques de prendre surtout du gras",
    trend: (d, dl) => (dl > 0.3 && d < 0.6 ? "Tu prends du muscle sans prendre trop de gras." : d >= 0.6 ? "Le gras monte vite : réduis un peu ton surplus." : "Masse maigre stable : mange un peu plus pour progresser."),
  },
  cut: {
    label: "Sèche", short: "sèche", perKg: 2.2, adj: -400, zone: [-500, -300],
    desc: "Perdre du gras en gardant tes muscles, pour être plus sec.",
    kcal: "Vise un déficit modéré : 300 à 500 kcal de moins que ce que tu dépenses.",
    why: "2,2 g par kilo protègent tes muscles pendant la sèche.",
    inz: "Dans la zone : parfait pour sécher", lo: "Déficit trop fort : tu risques de perdre du muscle", hi: "Pas encore assez de déficit pour sécher",
    trend: (d, dl) => (d < -0.3 && dl > -0.8 ? "Tu perds du gras sans perdre de muscle." : d < -0.3 ? "Tu perds aussi du muscle : garde tes protéines hautes et ne baisse pas trop les calories." : "Le gras ne baisse pas encore : vérifie ton déficit."),
  },
  loss: {
    label: "Perte de poids", short: "perte de poids", perKg: 1.6, adj: -500, zone: [-600, -400],
    desc: "Faire baisser la balance et le tour de taille.",
    kcal: "Vise un déficit de 400 à 600 kcal par jour, soit environ 0,5 kg par semaine.",
    why: "1,6 g par kilo t'aident à garder tes muscles et à moins avoir faim.",
    inz: "Dans la zone : parfait pour perdre du poids", lo: "Déficit trop fort : tu risques d'avoir faim et de craquer", hi: "Pas encore assez de déficit pour perdre du poids",
    trend: (d) => (d < -0.3 ? "Ton tour de taille et ta masse grasse baissent : continue comme ça." : "Ça stagne : vérifie tes portions et tes pas de la semaine."),
  },
};
const GOAL_ORDER = ["bulk", "cut", "loss"];

function GoalIcon({ id, size = 26 }) {
  const p = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  if (id === "bulk") return <svg {...p}><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></svg>;
  if (id === "cut") return <svg {...p}><path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z" /><path d="M9.5 15.5a2.5 2.5 0 0 0 2.5 2" /></svg>;
  return <svg {...p}><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M9 10a3 3 0 0 1 6 0" /><path d="M12 10l1.5-1.5" /></svg>;
}

// Formule US Navy (centimètres). Homme : taille + cou. Femme : taille + hanches + cou.
export function navyBodyFat(sex, h, waist, neck, hip) {
  if (!(h >= 120) || !(waist > neck) || !(neck > 0)) return null;
  let v;
  if (sex === 2) {
    if (!hip || waist + hip - neck <= 0) return null;
    v = 495 / (1.29579 - 0.35004 * Math.log10(waist + hip - neck) + 0.221 * Math.log10(h)) - 450;
  } else {
    v = 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(h)) - 450;
  }
  return v >= 3 && v <= 60 ? Math.round(v * 10) / 10 : null;
}

// Besoin du jour : Mifflin-St Jeor × activité (selon le nombre de séances).
function needs(body, weight, trainingDays) {
  const h = num(body.height), age = num(body.age) || 30;
  if (!(weight > 0) || !(h > 0)) return null;
  const bmr = 10 * weight + 6.25 * h - 5 * age + (body.sex === 2 ? -161 : 5);
  const f = trainingDays >= 6 ? 1.725 : trainingDays >= 4 ? 1.55 : trainingDays >= 2 ? 1.465 : 1.375;
  const tdee = bmr * f;
  const g = GOALS[body.goal] || GOALS.cut;
  return { bmr, f, tdee, goal: Math.round((tdee + g.adj) / 10) * 10 };
}

// ---------- Aliments (valeurs pour 100 g) ----------
const FOODS = [
  ["Blanc de poulet cuit", 165, 31, 0, 3.6, [["1 filet", 150]]], ["Escalope de dinde", 135, 29, 0, 2, [["1 escalope", 120]]],
  ["Steak haché 5 %", 137, 21, 0, 5, [["1 steak", 125]]], ["Steak haché 15 %", 215, 18, 0, 15, [["1 steak", 125]]],
  ["Bœuf (rumsteck)", 150, 28, 0, 4, [["1 pièce", 150]]], ["Thon au naturel", 116, 26, 0, 1, [["1 boîte", 140]]],
  ["Saumon", 208, 20, 0, 13, [["1 pavé", 125]]], ["Cabillaud", 82, 18, 0, 0.7, [["1 filet", 150]]],
  ["Crevettes", 99, 24, 0, 0.3, [["1 portion", 100]]], ["Œuf", 143, 12.6, 0.7, 9.5, [["1 œuf", 55], ["3 œufs", 165]]],
  ["Blanc d'œuf", 52, 11, 0.7, 0.2, [["3 blancs", 100]]], ["Jambon blanc", 113, 20, 1, 3, [["1 tranche", 40]]],
  ["Skyr nature", 63, 11, 4, 0.2, [["1 pot", 150]]], ["Fromage blanc 0 %", 47, 7.5, 4, 0.2, [["1 bol", 200]]],
  ["Yaourt grec", 120, 6, 4, 9, [["1 pot", 150]]], ["Cottage cheese", 98, 11, 3.4, 4.3, [["1 pot", 200]]],
  ["Whey (poudre)", 390, 78, 6, 6, [["1 dose", 30]]], ["Lait demi-écrémé", 46, 3.3, 4.8, 1.6, [["1 verre", 250]]],
  ["Emmental râpé", 380, 27, 0, 30, [["1 poignée", 20]]], ["Mozzarella", 250, 18, 2, 19, [["1 boule", 125]]],
  ["Riz blanc cuit", 130, 2.7, 28, 0.3, [["1 assiette", 200]]], ["Riz complet cuit", 123, 2.7, 26, 1, [["1 assiette", 200]]],
  ["Pâtes cuites", 157, 5.8, 30, 0.9, [["1 assiette", 200]]], ["Semoule cuite", 112, 3.8, 23, 0.2, [["1 assiette", 200]]],
  ["Quinoa cuit", 120, 4.4, 21, 1.9, [["1 assiette", 180]]], ["Pomme de terre cuite", 86, 1.9, 20, 0.1, [["2 moyennes", 250]]],
  ["Patate douce cuite", 86, 1.6, 20, 0.1, [["1 moyenne", 150]]], ["Frites", 312, 3.4, 41, 15, [["1 portion", 150]]],
  ["Flocons d'avoine", 372, 13.5, 59, 7, [["1 bol", 50]]], ["Pain complet", 247, 13, 41, 3.4, [["1 tranche", 35]]],
  ["Baguette", 270, 9, 56, 1.3, [["1/4 baguette", 60]]], ["Pain de mie", 265, 8, 49, 4, [["1 tranche", 25]]],
  ["Céréales (corn flakes)", 378, 7, 84, 0.9, [["1 bol", 40]]], ["Galette de riz", 387, 8, 81, 3, [["1 galette", 9]]],
  ["Banane", 89, 1.1, 23, 0.3, [["1 banane", 120]]], ["Pomme", 52, 0.3, 14, 0.2, [["1 pomme", 150]]],
  ["Orange", 47, 0.9, 12, 0.1, [["1 orange", 150]]], ["Fruits rouges", 45, 1, 9, 0.4, [["1 bol", 125]]],
  ["Brocoli cuit", 35, 2.4, 7, 0.4, [["1 portion", 150]]], ["Haricots verts", 31, 1.8, 7, 0.1, [["1 portion", 150]]],
  ["Courgette cuite", 17, 1.2, 3, 0.3, [["1 portion", 200]]], ["Salade verte", 15, 1.4, 2.9, 0.2, [["1 bol", 50]]],
  ["Tomate", 18, 0.9, 3.9, 0.2, [["1 tomate", 120]]], ["Lentilles cuites", 116, 9, 20, 0.4, [["1 portion", 200]]],
  ["Pois chiches cuits", 164, 8.9, 27, 2.6, [["1 portion", 150]]], ["Avocat", 160, 2, 9, 15, [["1/2 avocat", 80]]],
  ["Amandes", 579, 21, 22, 50, [["1 poignée", 30]]], ["Noix", 654, 15, 14, 65, [["1 poignée", 30]]],
  ["Beurre de cacahuète", 588, 25, 20, 50, [["1 c. à soupe", 15]]], ["Huile d'olive", 884, 0, 0, 100, [["1 c. à soupe", 10]]],
  ["Beurre", 717, 0.9, 0.1, 81, [["1 noisette", 10]]], ["Miel", 304, 0.3, 82, 0, [["1 c. à café", 8]]],
  ["Chocolat noir 70 %", 598, 7.8, 46, 43, [["2 carrés", 20]]], ["Pizza", 266, 11, 33, 10, [["1/2 pizza", 200]]],
  ["Burger", 254, 13, 26, 11, [["1 burger", 220]]], ["Barre protéinée", 360, 30, 35, 10, [["1 barre", 60]]],
  ["Jus d'orange", 45, 0.7, 10, 0.2, [["1 verre", 250]]], ["Soda", 42, 0, 10.6, 0, [["1 canette", 330]]],
].map(([name, k, p, g, l, por]) => ({ name, k, p, g, l, por }));

const MEALS = ["Petit-déj", "Déjeuner", "Collation", "Dîner"];
const MEAL_TO = ["au petit-déjeuner", "au déjeuner", "à la collation", "au dîner"];
const emptyDay = () => [[], [], [], []];
const sumItems = (items) => items.reduce((a, it) => ({ k: a.k + it.k * it.q / 100, p: a.p + it.p * it.q / 100, g: a.g + it.g * it.q / 100, l: a.l + it.l * it.q / 100 }), { k: 0, p: 0, g: 0, l: 0 });

// ---------- Styles ----------
const CSS = `
.cp *,.cp-sheet *{box-sizing:border-box;min-width:0}
.cp{font-family:Inter,sans-serif;color:var(--text)}
.cp-card{background:var(--surface);border-radius:16px;padding:16px;margin-bottom:12px}
.cp-card h2{font-size:14px;margin:0 0 12px;font-weight:700}
.cp-num{font-family:'Roboto Mono',monospace;font-variant-numeric:tabular-nums}
.cp-fine{font-size:11.5px;color:var(--text-muted);margin:6px 0 0;line-height:1.45}
.cp-btn{width:100%;height:50px;border:0;border-radius:12px;background:var(--accent);color:#12161A;font:700 15px Inter,sans-serif;cursor:pointer}
.cp-btn:disabled{opacity:.4;cursor:default}
.cp-link{background:none;border:0;color:var(--text-muted);font:500 13px Inter,sans-serif;cursor:pointer;padding:12px 0;width:100%}
.cp-dots{display:flex;gap:6px;margin-bottom:14px}.cp-dots i{height:4px;flex:1;border-radius:2px;background:var(--surface-raised)}.cp-dots i.on{background:var(--accent)}
.cp-step{font-size:12px;color:var(--text-muted);font-weight:600;margin:4px 0 6px}
.cp-h{font:400 23px/1.1 'Archivo Black',Inter,sans-serif;margin:0 0 6px}
.cp-lead{color:var(--text-muted);font-size:14px;margin:0 0 16px;line-height:1.45}
.cp-goal{display:grid;grid-template-columns:52px minmax(0,1fr);gap:12px;align-items:center;width:100%;text-align:left;background:var(--surface);border:1.5px solid transparent;border-radius:16px;padding:14px;margin-bottom:10px;cursor:pointer;color:var(--text);font-family:Inter}
.cp-goal.on{border-color:var(--accent);background:rgba(243,113,33,.08)}
.cp-goal .ic{width:52px;height:52px;border-radius:14px;background:var(--surface-raised);display:flex;align-items:center;justify-content:center;color:var(--accent)}
.cp-goal b{display:block;font-size:16px}
.cp-goal span{display:block;font-size:12.5px;color:var(--text-muted);margin-top:2px;line-height:1.35}
.cp-goal em{display:block;font-style:normal;font-size:11.5px;font-weight:700;color:var(--accent);margin-top:6px}
.cp-seg{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:12px}
.cp-seg button{height:40px;border-radius:10px;border:1px solid var(--surface-raised);background:transparent;color:var(--text);font:700 12.5px Inter;cursor:pointer}
.cp-seg button.on{background:var(--accent);border-color:var(--accent);color:#12161A}
.cp-row{display:flex;align-items:center;gap:10px;margin-bottom:10px}
.cp-row label{flex:1;font-size:13.5px;font-weight:600}
.cp-row label small{display:block;font-weight:400;font-size:11.5px;color:var(--text-muted)}
.cp-row input{width:92px;height:40px;border:1px solid transparent;border-radius:9px;background:var(--surface-raised);color:var(--text);text-align:center;font:700 16px 'Roboto Mono',monospace;outline:none}
.cp-row input:focus{border-color:var(--accent)}
.cp-unit{color:var(--text-muted);font-size:12px;width:24px}
.cp-gbar{display:flex;align-items:center;gap:10px;background:var(--surface);border-radius:14px;padding:10px 12px;margin-bottom:12px}
.cp-gbar .ic{width:36px;height:36px;border-radius:10px;background:var(--surface-raised);display:flex;align-items:center;justify-content:center;color:var(--accent);flex:none}
.cp-gbar div{flex:1}.cp-gbar b{display:block;font-size:14px}.cp-gbar span{font-size:12px;color:var(--text-muted)}
.cp-gbar button{border:1px solid var(--surface-raised);background:none;color:var(--text);border-radius:8px;padding:7px 10px;font:700 12px Inter;cursor:pointer;min-height:36px}
.cp-sw{display:grid;grid-template-columns:1fr 1fr;background:var(--surface);border-radius:12px;padding:4px;margin-bottom:12px}
.cp-sw button{height:40px;border:0;border-radius:9px;background:none;font:700 13.5px Inter;color:var(--text-muted);cursor:pointer}
.cp-sw button.on{background:var(--surface-raised);color:var(--text)}
.cp-bil{background:#111317;border:1px solid #1F2229;border-radius:18px;padding:14px 16px;margin-bottom:12px}
.cp-bil .top{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.cp-bil .top b{font-size:15px}.cp-bil .top span{color:#C6F432;font-size:12px;font-weight:600;text-align:right}
.cp-bil svg{display:block;width:100%;max-width:340px;margin:0 auto}
.cp-needle{transition:transform .9s cubic-bezier(.34,1.45,.64,1);transform-origin:150px 150px}
.cp-bil .m{text-align:center;font-size:13px;margin:-14px 0 10px;font-weight:600;line-height:1.35}
.cp-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.cp-two div{background:#1F2229;border-radius:12px;padding:8px 10px}
.cp-two p{margin:0;font-size:11px;color:#8E95A2}.cp-two b{font:700 17px 'Roboto Mono',monospace}
.cp-kc{display:grid;grid-template-columns:132px minmax(0,1fr);gap:14px;align-items:center}
.cp-kc svg{width:132px;height:132px}
.cp-kc .left{font-size:12px;color:var(--text-muted)}
.cp-kc .left b{display:block;font:700 24px 'Roboto Mono',monospace;color:var(--text)}
.cp-mac{display:grid;gap:9px;margin-top:14px}
.cp-mac div{display:grid;grid-template-columns:72px minmax(0,1fr) 92px;gap:8px;align-items:center;font-size:12.5px}
.cp-mac .t{height:8px;border-radius:4px;background:var(--surface-raised);overflow:hidden}.cp-mac .t i{display:block;height:100%;border-radius:4px;transition:width .3s}
.cp-mac span:last-child{font:500 12px 'Roboto Mono',monospace;color:var(--text-muted);text-align:right}
.cp-hint{margin-top:12px;font-size:12.5px;border-radius:10px;padding:9px 11px;line-height:1.4}
.cp-meal{background:var(--surface);border-radius:16px;padding:14px;margin-bottom:10px}
.cp-meal header{display:flex;align-items:center;gap:8px;margin:0 0 6px}
.cp-meal header b{flex:1;font-size:15px}
.cp-meal header span{font:700 12px 'Roboto Mono',monospace;color:var(--text-muted)}
.cp-food{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px;align-items:center;padding:7px 0;border-top:1px solid var(--surface-raised);font-size:13.5px}
.cp-food small{display:block;color:var(--text-muted);font-size:11.5px}
.cp-food .k{font:600 12.5px 'Roboto Mono',monospace;color:var(--text-muted)}
.cp-food button{width:32px;height:32px;border:0;border-radius:8px;background:var(--surface-raised);color:var(--text-muted);cursor:pointer;font-size:13px}
.cp-mbtn{display:flex;gap:6px;margin-top:8px}
.cp-mbtn button{flex:1;height:40px;border-radius:10px;border:1.5px solid var(--accent);background:none;color:var(--accent);font:700 12.5px Inter;cursor:pointer}
.cp-mbtn button.ghost{border-color:var(--surface-raised);color:var(--text-muted)}
.cp-hero{display:flex;gap:14px;align-items:center}
.cp-big{font:700 34px/1 'Roboto Mono',monospace;color:var(--accent)}
.cp-chip{display:inline-block;margin-top:6px;padding:3px 8px;border-radius:20px;font:700 11.5px 'Roboto Mono',monospace;background:rgba(74,222,148,.12)}
.cp-scale{position:relative;height:8px;border-radius:4px;margin:16px 0 4px;background:linear-gradient(90deg,#4ADE94 0 30%,#F2C94C 30% 55%,#F37121 55% 80%,#E5484D 80%)}
.cp-scale i{position:absolute;top:-4px;width:4px;height:16px;border-radius:2px;background:var(--text);transition:left .4s}
.cp-lbl{display:flex;justify-content:space-between;font-size:10.5px;color:var(--text-muted)}
.cp-lean{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px}
.cp-lean div{background:var(--surface-raised);border-radius:10px;padding:9px 11px}
.cp-lean b{display:block;font:700 16px 'Roboto Mono',monospace}
.cp-lean span{font-size:11px;color:var(--text-muted)}
.cp-tabs{display:flex;gap:6px;margin-bottom:8px;flex-wrap:wrap}
.cp-tabs button{border:1px solid var(--surface-raised);background:none;color:var(--text);border-radius:8px;padding:6px 10px;font:700 12px Inter;cursor:pointer;min-height:34px}
.cp-tabs button.on{border-color:var(--accent);color:var(--accent)}
.cp-back{--bg:#111417;--surface:#1C2024;--surface-raised:#262B30;--accent:#F37121;--accent-dark:#C2560F;--success:#4ADE94;--superset:#E5484D;--text:#F5F6F3;--text-muted:#8B9199;position:fixed;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center;z-index:70}
.cp-sheet{width:min(100%,640px);max-height:90vh;overflow-y:auto;overflow-x:hidden;background:var(--surface);border-radius:20px 20px 0 0;padding:18px max(16px,env(safe-area-inset-right)) calc(18px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));box-sizing:border-box;font-family:Inter,sans-serif;color:var(--text)}
.cp-sheet h3{font-size:18px;margin:0 0 10px}
.cp-search{width:100%;height:46px;border:1px solid var(--surface-raised);border-radius:12px;background:var(--bg);color:var(--text);padding:0 12px;font-size:16px;font-family:Inter;outline:none}
.cp-search:focus{border-color:var(--accent)}
.cp-res{margin:10px 0;display:grid;gap:4px;max-height:260px;overflow:auto}
.cp-res .lab{font-size:11.5px;font-weight:700;color:var(--text-muted);margin:6px 2px 2px}
.cp-res button{display:flex;justify-content:space-between;gap:8px;text-align:left;border:1px solid transparent;border-radius:10px;background:var(--bg);color:var(--text);padding:10px 12px;cursor:pointer;font:500 13.5px Inter}
.cp-res button.on{border-color:var(--accent)}
.cp-res small{color:var(--text-muted);font:500 11.5px 'Roboto Mono',monospace;white-space:nowrap}
.cp-qty{display:flex;align-items:center;gap:8px;margin:8px 0;flex-wrap:wrap}
.cp-qty input{width:90px;height:44px;border:1px solid transparent;border-radius:10px;background:var(--surface-raised);color:var(--text);text-align:center;font:700 17px 'Roboto Mono',monospace;outline:none}
.cp-qty button{height:40px;padding:0 12px;border:1px solid var(--surface-raised);border-radius:10px;background:none;color:var(--text);font:700 12.5px Inter;cursor:pointer}
.cp-four{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:10px 0}
.cp-four div{background:var(--bg);border-radius:10px;padding:8px 4px;text-align:center}
.cp-four b{display:block;font:700 15px 'Roboto Mono',monospace}.cp-four span{font-size:10.5px;color:var(--text-muted)}
.cp-four div:nth-child(2) b{color:var(--accent)}
.cp-quick{display:grid;grid-template-columns:minmax(0,1fr) 84px 84px;gap:6px;margin-top:6px}
.cp-quick input{height:42px;border:1px solid transparent;border-radius:10px;background:var(--surface-raised);color:var(--text);padding:0 10px;font:500 14px Inter;outline:none}
.cp-quick input:focus{border-color:var(--accent)}
@media (prefers-reduced-motion:reduce){.cp-needle,.cp *{transition:none!important}}
`;

// ---------- Compteur du bilan du jour (repris de Forge) ----------
const D = { BG: "#111317", FACE: "#16181D", RIM: "#2E323B", RIM2: "#3A3F4A", TX: "#F2F3F5", TX2: "#B4BAC4", MUT: "#8E95A2", AMB: "#F5B342", LIME: "#C6F432", COR: "#FF6B5A", NEEDLE: "#FF5A3D" };
const DMIN = -1000, DMAX = 1000, cx = 150, cy = 150, R = 128;
const ang = (v) => ((210 - (240 * (Math.min(DMAX, Math.max(DMIN, v)) - DMIN)) / (DMAX - DMIN)) * Math.PI) / 180;
const Pt = (r, a) => [cx + Math.cos(a) * r, cy - Math.sin(a) * r];
const f1 = (n) => n.toFixed(1);
function dialFace(zone) {
  const band = (r, v1, v2, col, w) => {
    const a1 = ang(v1), a2 = ang(v2), p1 = Pt(r, a1), p2 = Pt(r, a2);
    return `<path d="M${f1(p1[0])} ${f1(p1[1])} A${r} ${r} 0 ${Math.abs(a1 - a2) > Math.PI ? 1 : 0} 1 ${f1(p2[0])} ${f1(p2[1])}" fill="none" stroke="${col}" stroke-width="${w}"/>`;
  };
  let s = `<circle cx="${cx}" cy="${cy}" r="${R + 8}" fill="${D.RIM}"/><circle cx="${cx}" cy="${cy}" r="${R + 3}" fill="${D.RIM2}"/><circle cx="${cx}" cy="${cy}" r="${R}" fill="${D.FACE}"/>`;
  s += band(R - 14, DMIN, zone[0], D.AMB, 7) + band(R - 14, zone[0], zone[1], D.LIME, 7) + band(R - 14, zone[1], DMAX, D.COR, 7);
  for (let v = DMIN; v <= DMAX; v += 50) {
    const major = v % 250 === 0, a = ang(v), p = Pt(R - 4, a), q = Pt(R - (major ? 24 : 14), a);
    s += `<line x1="${f1(p[0])}" y1="${f1(p[1])}" x2="${f1(q[0])}" y2="${f1(q[1])}" stroke="${major ? D.TX : D.MUT}" stroke-width="${major ? 2.5 : 1.2}" stroke-linecap="round"/>`;
    if (v % 500 === 0) {
      const t = Pt(R - 42, a);
      s += `<text x="${f1(t[0])}" y="${f1(t[1] + 4)}" text-anchor="middle" font-size="12" font-weight="500" fill="${D.TX2}" font-family="Inter">${v > 0 ? "+" : ""}${v}</text>`;
    }
  }
  s += `<text x="${cx}" y="${cy - 48}" text-anchor="middle" font-size="10" letter-spacing="2" fill="${D.MUT}" font-family="Inter">KCAL / JOUR</text>`;
  return s;
}

function BilanDuJour({ goal, eaten, tdee, morning }) {
  const G = GOALS[goal] || GOALS.cut;
  const face = useMemo(() => dialFace(G.zone), [goal]);
  // Dépensé jusqu'ici : la journée complète est comptée à partir de 21 h.
  const now = new Date();
  const part = Math.min(1, (now.getHours() * 60 + now.getMinutes()) / (21 * 60));
  const spent = Math.round((tdee * part) / 10) * 10;
  const bal = morning ? DMIN : Math.round((eaten - spent) / 10) * 10;
  const inZ = bal >= G.zone[0] && bal <= G.zone[1];
  const vc = morning ? D.MUT : inZ ? D.LIME : bal < G.zone[0] ? D.AMB : D.COR;
  const deg = 90 - (ang(bal) * 180) / Math.PI;
  const zt = G.zone.map((v) => (v > 0 ? "+" : "−") + Math.abs(v)).join(" à ");
  const midday = !morning && part < 1 && !inZ;
  const msg = morning ? "Normal le matin : ajoute tes repas" : midday ? `En cours de journée : vise ${zt} kcal ce soir` : inZ ? G.inz : bal < G.zone[0] ? G.lo : G.hi;
  const [shown, setShown] = useState(-120);
  useEffect(() => { const t = requestAnimationFrame(() => setShown(deg)); return () => cancelAnimationFrame(t); }, [deg]);
  return (
    <section className="cp-bil" aria-label="Bilan du jour">
      <div className="top"><b>Bilan du jour</b><span>Objectif : {G.short}</span></div>
      <svg viewBox="0 0 300 245" role="img" aria-label={morning ? "Compteur : pas encore de repas" : `Compteur : bilan ${bal} kcal`}>
        <g dangerouslySetInnerHTML={{ __html: face }} />
        <g className="cp-needle" style={{ transform: `rotate(${shown}deg)` }}>
          <polygon points={`${cx},${cy - (R - 12)} ${cx - 5},${cy} ${cx},${cy + 22} ${cx + 5},${cy}`} fill={D.NEEDLE} />
        </g>
        <circle cx={cx} cy={cy} r="13" fill={D.RIM2} />
        <circle cx={cx} cy={cy} r="7" fill={D.TX} />
        <rect x={cx - 52} y={cy + 30} width="104" height="40" rx="8" fill={D.BG} stroke={D.RIM2} />
        <text x={cx} y={cy + 58} textAnchor="middle" fontSize="24" fontWeight="500" fontFamily="Roboto Mono, monospace" fill={vc}>{morning ? "—" : (bal > 0 ? "+" : "") + bal.toLocaleString("fr-FR")}</text>
      </svg>
      <p className="m" style={{ color: midday ? D.TX2 : vc }}>{msg}</p>
      <div className="cp-two">
        <div><p>Mangé</p><b style={{ color: "#7DBBFF" }}>{int(eaten)}</b></div>
        <div><p>Dépensé</p><b style={{ color: "#FF8A3D" }}>≈ {int(spent)}</b></div>
      </div>
      <p className="cp-fine" style={{ color: "#8E95A2" }}>Bilan = mangé − dépensé jusqu'ici. Le dépensé est estimé avec ton profil et tes séances de la semaine.</p>
    </section>
  );
}

// ---------- Fenêtre "Ajouter un aliment" ----------
function AddFoodSheet({ meal, onAdd, onClose }) {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState(null);
  const [grams, setGrams] = useState("100");
  const [off, setOff] = useState({ state: "idle", items: [] });
  const [quick, setQuick] = useState({ name: "", k: "", p: "" });
  const query = plain(q.trim());
  const local = (query ? FOODS.filter((f) => plain(f.name).includes(query)) : FOODS).slice(0, query ? 20 : 12);

  // Produits du commerce : base Open Food Facts (si la connexion le permet).
  useEffect(() => {
    if (query.length < 3) { setOff({ state: "idle", items: [] }); return undefined; }
    let stop = false;
    setOff((o) => ({ ...o, state: "loading" }));
    const t = setTimeout(async () => {
      try {
        const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q.trim())}&search_simple=1&action=process&json=1&page_size=12&fields=product_name,brands,nutriments`;
        const res = await fetch(url);
        const data = await res.json();
        if (stop) return;
        const items = (data.products || [])
          .map((x) => {
            const n = x.nutriments || {};
            const k = num(n["energy-kcal_100g"]) || num(n["energy_100g"]) / 4.184;
            return { name: [x.product_name, x.brands && x.brands.split(",")[0]].filter(Boolean).join(" · "), k: Math.round(k), p: num(n.proteins_100g), g: num(n.carbohydrates_100g), l: num(n.fat_100g), por: [["100 g", 100]] };
          })
          .filter((x) => x.name && x.k > 0)
          .slice(0, 10);
        setOff({ state: "done", items });
      } catch (e) {
        if (!stop) setOff({ state: "error", items: [] });
      }
    }, 450);
    return () => { stop = true; clearTimeout(t); };
  }, [query]);

  const pick = (f) => { setPicked(f); setGrams(String(f.por[0][1])); };
  const g = num(grams);
  const val = (x) => (picked ? (picked[x] * g) / 100 : 0);

  return createPortal(
    <div className="cp-back" onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label={`Ajouter ${MEAL_TO[meal]}`}>
      <div className="cp-sheet modal-pop">
        <h3>Ajouter {MEAL_TO[meal]}</h3>
        <input className="cp-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un aliment ou un produit" aria-label="Rechercher un aliment" autoComplete="off" />
        <div className="cp-res">
          {local.map((f) => (
            <button key={f.name} className={picked === f ? "on" : ""} onClick={() => pick(f)}>
              <span>{f.name}</span><small>{f.k} kcal · {String(f.p).replace(".", ",")} g P</small>
            </button>
          ))}
          {query.length >= 3 && <div className="lab">Produits du commerce (Open Food Facts)</div>}
          {off.state === "loading" && <p className="cp-fine">Recherche…</p>}
          {off.state === "error" && <p className="cp-fine">Recherche indisponible sans connexion. Utilise la liste ou l'ajout rapide.</p>}
          {off.state === "done" && !off.items.length && <p className="cp-fine">Aucun produit trouvé.</p>}
          {off.items.map((f, i) => (
            <button key={f.name + i} className={picked === f ? "on" : ""} onClick={() => pick(f)}>
              <span>{f.name}</span><small>{f.k} kcal · {fr1(f.p)} g P</small>
            </button>
          ))}
          {!local.length && query.length < 3 && <p className="cp-fine">Aucun aliment trouvé.</p>}
        </div>
        {picked && (
          <>
            <div className="cp-qty">
              <input value={grams} onChange={(e) => setGrams(e.target.value.replace(/[^0-9]/g, "").slice(0, 4))} inputMode="numeric" aria-label="Quantité en grammes" />
              <span className="cp-unit">g</span>
              {picked.por.map(([n, v]) => <button key={n} onClick={() => setGrams(String(v))}>{n}</button>)}
            </div>
            <div className="cp-four">
              <div><b>{int(val("k"))}</b><span>kcal</span></div>
              <div><b>{int(val("p"))}</b><span>protéines</span></div>
              <div><b>{int(val("g"))}</b><span>glucides</span></div>
              <div><b>{int(val("l"))}</b><span>lipides</span></div>
            </div>
            <button className="cp-btn" disabled={!(g > 0)} onClick={() => onAdd({ name: picked.name, k: picked.k, p: picked.p, g: picked.g, l: picked.l, q: g })}>Ajouter</button>
          </>
        )}
        {!picked && (
          <>
            <div className="lab" style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", margin: "10px 2px 0" }}>Ajout rapide</div>
            <div className="cp-quick">
              <input value={quick.name} onChange={(e) => setQuick({ ...quick, name: e.target.value })} placeholder="Nom (ex. resto)" aria-label="Nom du plat" />
              <input value={quick.k} onChange={(e) => setQuick({ ...quick, k: e.target.value.replace(/[^0-9]/g, "") })} inputMode="numeric" placeholder="kcal" aria-label="Calories" />
              <input value={quick.p} onChange={(e) => setQuick({ ...quick, p: e.target.value.replace(/[^0-9]/g, "") })} inputMode="numeric" placeholder="g prot." aria-label="Protéines en grammes" />
            </div>
            <button className="cp-btn" style={{ marginTop: 8 }} disabled={!(num(quick.k) > 0)} onClick={() => onAdd({ name: quick.name.trim() || "Ajout rapide", k: num(quick.k), p: num(quick.p), g: 0, l: 0, q: 100, quick: true })}>Ajouter</button>
          </>
        )}
        <button className="cp-link" onClick={onClose}>Fermer</button>
      </div>
      <style>{CSS}</style>
    </div>,
    document.body
  );
}

// ---------- Petite courbe (masse grasse, tour de taille, poids) ----------
function MiniChart({ points, unit }) {
  const ref = useRef(null);
  const [w, setW] = useState(340);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(() => ref.current && setW(ref.current.clientWidth || 340));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  const H = 130, P = 22;
  if (points.length < 2) return <div ref={ref} className="cp-fine" style={{ padding: "18px 0" }}>La courbe apparaît dès ta deuxième mesure.</div>;
  const vals = points.map((p) => p.v), lo = Math.min(...vals) - 0.5, hi = Math.max(...vals) + 0.5;
  const x = (i) => P + (i * (w - 2 * P)) / (points.length - 1);
  const y = (v) => 14 + ((hi - v) / (hi - lo)) * (H - 40);
  const xy = points.map((p, i) => [x(i), y(p.v)]);
  const last = xy[xy.length - 1];
  return (
    <svg ref={ref} viewBox={`0 0 ${w} ${H}`} width="100%" height={H} role="img" aria-label="Courbe d'évolution">
      <path d={`M${xy.map((p) => p.join(",")).join("L")}L${last[0]},${H - 24}L${xy[0][0]},${H - 24}Z`} fill="var(--accent)" fillOpacity="0.12" />
      <polyline points={xy.map((p) => p.join(",")).join(" ")} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="4.5" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
      <text x={last[0] - 6} y={Math.max(12, last[1] - 10)} textAnchor="end" fill="var(--text)" fontSize="12" fontFamily="Roboto Mono, monospace" fontWeight="700">{fr1(vals[vals.length - 1])}{unit}</text>
      <text x={P} y={H - 6} fill="var(--text-muted)" fontSize="10.5" fontFamily="Inter">{shortDate(points[0].d)}</text>
      <text x={w - P} y={H - 6} textAnchor="end" fill="var(--text-muted)" fontSize="10.5" fontFamily="Inter">{shortDate(points[points.length - 1].d)}</text>
    </svg>
  );
}

// ---------- Formulaire de mesures ----------
function MeasureForm({ body, draft, setDraft, setBody }) {
  const f = (k) => (e) => setDraft({ ...draft, [k]: e.target.value.replace(/[^0-9.,]/g, "").slice(0, 5) });
  return (
    <>
      <div className="cp-seg" role="group" aria-label="Sexe">
        <button className={body.sex !== 2 ? "on" : ""} aria-pressed={body.sex !== 2} onClick={() => setBody({ ...body, sex: 1 })}>Homme</button>
        <button className={body.sex === 2 ? "on" : ""} aria-pressed={body.sex === 2} onClick={() => setBody({ ...body, sex: 2 })}>Femme</button>
      </div>
      <div className="cp-row"><label htmlFor="cp-h">Taille</label><input id="cp-h" inputMode="numeric" value={body.height || ""} onChange={(e) => setBody({ ...body, height: e.target.value.replace(/[^0-9]/g, "").slice(0, 3) })} /><span className="cp-unit">cm</span></div>
      <div className="cp-row"><label htmlFor="cp-age">Âge</label><input id="cp-age" inputMode="numeric" value={body.age || ""} onChange={(e) => setBody({ ...body, age: e.target.value.replace(/[^0-9]/g, "").slice(0, 2) })} /><span className="cp-unit">ans</span></div>
      <div className="cp-row"><label htmlFor="cp-w">Poids</label><input id="cp-w" inputMode="decimal" value={draft.weight} onChange={f("weight")} /><span className="cp-unit">kg</span></div>
      <div className="cp-row"><label htmlFor="cp-ws">Tour de taille<small>au nombril, ventre relâché</small></label><input id="cp-ws" inputMode="decimal" value={draft.waist} onChange={f("waist")} /><span className="cp-unit">cm</span></div>
      <div className="cp-row"><label htmlFor="cp-n">Tour de cou<small>sous la pomme d'Adam</small></label><input id="cp-n" inputMode="decimal" value={draft.neck} onChange={f("neck")} /><span className="cp-unit">cm</span></div>
      {body.sex === 2 && (
        <div className="cp-row"><label htmlFor="cp-hp">Tour de hanches<small>au plus large des fesses</small></label><input id="cp-hp" inputMode="decimal" value={draft.hip} onChange={f("hip")} /><span className="cp-unit">cm</span></div>
      )}
      <p className="cp-fine">Mesure le matin, à jeun. Le cou bouge très peu : l'appli garde la dernière valeur.</p>
    </>
  );
}

// ======================================================================
export default function CorpsView({ trainingDays = 4 }) {
  const [body, setBodyRaw] = useState(() => load(KEY_BODY, { goal: null, sex: 1, height: "", age: "", entries: [] }));
  const [meals, setMealsRaw] = useState(() => load(KEY_MEALS, {}));
  const [tab, setTabRaw] = useState(() => load(KEY_TAB, "repas"));
  const [step, setStep] = useState(() => (load(KEY_BODY, {}).goal ? "dash" : "goal"));
  const [pendingGoal, setPendingGoal] = useState(body.goal);
  const [sheet, setSheet] = useState(null);
  const [chart, setChart] = useState("bf");
  const [saved, setSaved] = useState(false);

  const setBody = (b) => { setBodyRaw(b); save(KEY_BODY, b); };
  const setMeals = (m) => { setMealsRaw(m); save(KEY_MEALS, m); };
  const setTab = (t) => { setTabRaw(t); save(KEY_TAB, t); };

  // Dernières valeurs connues (le cou et les hanches se gardent d'une fois sur l'autre).
  const entries = [...(body.entries || [])].sort((a, b) => (a.date < b.date ? -1 : 1));
  const lastOf = (k) => { for (let i = entries.length - 1; i >= 0; i--) if (num(entries[i][k]) > 0) return num(entries[i][k]); return 0; };
  const [draft, setDraft] = useState(() => ({ weight: lastOf("weight") ? String(lastOf("weight")).replace(".", ",") : "", waist: lastOf("waist") ? String(lastOf("waist")).replace(".", ",") : "", neck: lastOf("neck") ? String(lastOf("neck")).replace(".", ",") : "", hip: lastOf("hip") ? String(lastOf("hip")).replace(".", ",") : "" }));

  const saveMeasures = () => {
    const e = { date: today(), weight: num(draft.weight) || null, waist: num(draft.waist) || null, neck: num(draft.neck) || null, hip: num(draft.hip) || null };
    const rest = (body.entries || []).filter((x) => x.date !== e.date);
    setBody({ ...body, entries: [...rest, e] });
    setSaved(true);
    setTimeout(() => setSaved(false), 1600);
  };

  // Séries calculées (une estimation par mesure qui a un tour de taille).
  const series = useMemo(() => {
    let neck = 0, hip = 0, weight = 0;
    return entries.map((e) => {
      if (num(e.neck)) neck = num(e.neck);
      if (num(e.hip)) hip = num(e.hip);
      if (num(e.weight)) weight = num(e.weight);
      const bf = num(e.waist) ? navyBodyFat(body.sex, num(body.height), num(e.waist), neck, hip) : null;
      return { d: e.date, bf, waist: num(e.waist) || null, weight: num(e.weight) || null, lean: bf != null && weight ? weight * (1 - bf / 100) : null };
    });
  }, [body]);

  const G = GOALS[body.goal] || GOALS.cut;
  const weight = num(draft.weight) || lastOf("weight");
  const bfNow = navyBodyFat(body.sex, num(body.height), num(draft.waist), num(draft.neck), num(draft.hip));
  const bfPts = series.filter((x) => x.bf != null);
  const ref = bfPts.find((x) => x.d >= iso(new Date(Date.now() - 31 * 86400000))) || bfPts[0];
  const trendD = bfNow != null && ref && ref.d !== today() ? bfNow - ref.bf : null;
  const trendLean = bfNow != null && ref && ref.lean != null && weight ? weight * (1 - bfNow / 100) - ref.lean : null;

  const N = needs(body, weight, trainingDays);
  const proteinTarget = weight ? Math.round((weight * G.perKg) / 5) * 5 : 0;

  // Repas du jour
  const day = meals[today()] || emptyDay();
  const yday = meals[yesterday()] || emptyDay();
  const all = sumItems(day.flat());
  const setDay = (d) => setMeals({ ...meals, [today()]: d });
  const addItem = (m, item) => { const d = day.map((x) => [...x]); d[m].push(item); setDay(d); setSheet(null); };
  const removeItem = (m, j) => { const d = day.map((x) => [...x]); d[m].splice(j, 1); setDay(d); };
  const copyYesterday = (m) => { const d = day.map((x) => [...x]); d[m] = yday[m].map((x) => ({ ...x })); setDay(d); };

  // ----- Premier lancement : objectif -----
  if (step === "goal") {
    return (
      <div className="cp">
        <style>{CSS}</style>
        {!body.goal && <div className="cp-dots"><i className="on" /><i /></div>}
        {!body.goal && <div className="cp-step">Étape 1 sur 2</div>}
        <h3 className="cp-h">Quel est ton objectif ?</h3>
        <p className="cp-lead">L'appli adapte tes calories, tes protéines et ses conseils. Tu pourras changer plus tard.</p>
        {GOAL_ORDER.map((id) => (
          <button key={id} className={"cp-goal" + (pendingGoal === id ? " on" : "")} aria-pressed={pendingGoal === id} onClick={() => setPendingGoal(id)}>
            <span className="ic"><GoalIcon id={id} /></span>
            <span><b>{GOALS[id].label}</b><span>{GOALS[id].desc}</span><em>{String(GOALS[id].perKg).replace(".", ",")} g de protéines par kg</em></span>
          </button>
        ))}
        <button className="cp-btn" disabled={!pendingGoal} onClick={() => { setBody({ ...body, goal: pendingGoal }); setStep(body.goal ? "dash" : "measures"); }}>
          {body.goal ? "Valider" : "Continuer"}
        </button>
        {body.goal && <button className="cp-link" onClick={() => setStep("dash")}>Annuler</button>}
      </div>
    );
  }

  // ----- Premier lancement : mesures -----
  if (step === "measures") {
    const ok = num(body.height) >= 120 && num(draft.weight) > 0;
    return (
      <div className="cp">
        <style>{CSS}</style>
        <div className="cp-dots"><i className="on" /><i className="on" /></div>
        <div className="cp-step">Étape 2 sur 2</div>
        <h3 className="cp-h">Tes mesures</h3>
        <p className="cp-lead">Prends-les le matin, à jeun, avec un mètre ruban.</p>
        <div className="cp-card"><MeasureForm body={body} draft={draft} setDraft={setDraft} setBody={setBody} /></div>
        <button className="cp-btn" disabled={!ok} onClick={() => { saveMeasures(); setStep("dash"); }}>Voir mes résultats</button>
        {!ok && <p className="cp-fine" style={{ textAlign: "center" }}>Entre au moins ta taille et ton poids.</p>}
        <button className="cp-link" onClick={() => setStep("goal")}>Retour</button>
      </div>
    );
  }

  // ----- Tableau de bord -----
  const left = N ? N.goal - all.k : 0;
  const L = N ? Math.round((N.goal * 0.27) / 9) : 0;
  const Gc = N ? Math.max(0, Math.round((N.goal - proteinTarget * 4 - L * 9) / 4)) : 0;
  const miss = proteinTarget - all.p;
  const zoneLimits = body.sex === 2 ? [14, 21, 25, 32, 45] : [6, 14, 18, 25, 35];
  const z = zoneLimits;
  const pos = bfNow == null ? 0 : bfNow <= z[1] ? ((bfNow - z[0]) / (z[1] - z[0])) * 30 : bfNow <= z[2] ? 30 + ((bfNow - z[1]) / (z[2] - z[1])) * 25 : bfNow <= z[3] ? 55 + ((bfNow - z[2]) / (z[3] - z[2])) * 25 : 80 + ((bfNow - z[3]) / (z[4] - z[3])) * 20;
  const chartPts = series.map((x) => ({ d: x.d, v: chart === "bf" ? x.bf : chart === "ws" ? x.waist : x.weight })).filter((x) => x.v != null);

  return (
    <div className="cp">
      <style>{CSS}</style>
      <div className="cp-gbar">
        <div className="ic"><GoalIcon id={body.goal} size={22} /></div>
        <div><b>{G.label}</b><span>{String(G.perKg).replace(".", ",")} g de protéines par kg</span></div>
        <button onClick={() => { setPendingGoal(body.goal); setStep("goal"); }}>Changer</button>
      </div>
      <div className="cp-sw" role="group" aria-label="Partie de l'onglet">
        <button className={tab === "repas" ? "on" : ""} aria-pressed={tab === "repas"} onClick={() => setTab("repas")}>Repas</button>
        <button className={tab === "corps" ? "on" : ""} aria-pressed={tab === "corps"} onClick={() => setTab("corps")}>Corps</button>
      </div>

      {tab === "repas" && (
        <>
          {N ? <BilanDuJour goal={body.goal} eaten={all.k} tdee={N.tdee} morning={all.k === 0} /> : (
            <div className="cp-card"><p className="cp-fine">Ajoute ta taille et ton poids dans Corps pour voir ton bilan du jour.</p></div>
          )}
          {N && (
            <section className="cp-card" aria-label="Calories et protéines du jour">
              <h2>Aujourd'hui</h2>
              <div className="cp-kc">
                <svg viewBox="0 0 132 132" aria-hidden="true">
                  <circle cx="66" cy="66" r="56" fill="none" stroke="var(--surface-raised)" strokeWidth="12" />
                  <circle cx="66" cy="66" r="56" fill="none" stroke="var(--accent)" strokeWidth="12" strokeLinecap="round" strokeDasharray="351.9" strokeDashoffset={351.9 * (1 - Math.min(1, all.k / N.goal))} transform="rotate(-90 66 66)" style={{ transition: "stroke-dashoffset .5s" }} />
                  <text x="66" y="64" textAnchor="middle" fill="var(--text)" fontFamily="Roboto Mono, monospace" fontWeight="700" fontSize="22">{int(all.k)}</text>
                  <text x="66" y="84" textAnchor="middle" fill="var(--text-muted)" fontFamily="Inter" fontSize="11">/ {int(N.goal)} kcal</text>
                </svg>
                <div className="left">
                  {left >= 0 ? "Il te reste" : "Dépassé de"}
                  <b style={{ color: left >= 0 ? "var(--text)" : "var(--accent)" }}>{int(Math.abs(left))} kcal</b>
                  pour ta {G.short}
                </div>
              </div>
              <div className="cp-mac">
                {[["Protéines", all.p, proteinTarget, "var(--accent)"], ["Glucides", all.g, Gc, "#7CC4F2"], ["Lipides", all.l, L, "#F2C94C"]].map(([n, v, t, c]) => (
                  <div key={n}><span>{n}</span><span className="t"><i style={{ width: `${t ? Math.min(100, (v / t) * 100) : 0}%`, background: c }} /></span><span>{int(v)} / {t} g</span></div>
                ))}
              </div>
              <div className="cp-hint" style={{ background: miss > 5 ? "rgba(243,113,33,.1)" : "rgba(74,222,148,.12)" }}>
                {miss > 5 ? <>Il te manque <b>{int(miss)} g de protéines</b> : par exemple {miss > 30 ? "1 filet de poulet (46 g)" : miss > 18 ? "1 boîte de thon (36 g)" : "1 skyr (17 g)"}.</> : "Protéines du jour atteintes."}
              </div>
              <p className="cp-fine">
                Calcul : besoin de base {int(N.bmr)} kcal × {String(N.f).replace(".", ",")} ({trainingDays} séance{trainingDays > 1 ? "s" : ""} par semaine) = {int(N.tdee)} kcal, {G.adj > 0 ? "+" : "−"} {Math.abs(G.adj)} kcal pour ton objectif. {G.kcal}
              </p>
            </section>
          )}
          {MEALS.map((label, m) => {
            const items = day[m] || [];
            const t = sumItems(items);
            const yItems = yday[m] || [];
            return (
              <section className="cp-meal" key={label}>
                <header><b>{label}</b><span>{items.length ? `${int(t.k)} kcal · ${int(t.p)} g prot.` : ""}</span></header>
                {items.map((it, j) => (
                  <div className="cp-food" key={j}>
                    <span>{it.name}<small>{it.quick ? "" : `${int(it.q)} g · `}{int((it.p * it.q) / 100)} g prot.</small></span>
                    <span className="k">{int((it.k * it.q) / 100)}</span>
                    <button onClick={() => removeItem(m, j)} aria-label={`Retirer ${it.name}`}>✕</button>
                  </div>
                ))}
                <div className="cp-mbtn">
                  <button onClick={() => setSheet(m)}>+ Ajouter</button>
                  {!items.length && yItems.length > 0 && <button className="ghost" onClick={() => copyYesterday(m)}>Comme hier ({int(sumItems(yItems).k)} kcal)</button>}
                </div>
              </section>
            );
          })}
          <p className="cp-fine">Recherche dans la liste d'aliments courants et, avec internet, dans la base Open Food Facts des produits du commerce.</p>
        </>
      )}

      {tab === "corps" && (
        <>
          <section className="cp-card" aria-label="Masse grasse estimée">
            <h2>Masse grasse estimée</h2>
            <div className="cp-hero">
              <svg width="118" height="118" viewBox="0 0 120 120" aria-hidden="true" style={{ flex: "none" }}>
                <circle cx="60" cy="60" r="50" fill="none" stroke="var(--surface-raised)" strokeWidth="10" />
                <circle cx="60" cy="60" r="50" fill="none" stroke="var(--accent)" strokeWidth="10" strokeLinecap="round" strokeDasharray="314" strokeDashoffset={bfNow == null ? 314 : 314 * (1 - Math.min(bfNow, 40) / 40)} transform="rotate(-90 60 60)" style={{ transition: "stroke-dashoffset .5s" }} />
              </svg>
              <div>
                <div className="cp-big">{bfNow == null ? "–" : `${fr1(bfNow)} %`}</div>
                {trendD != null && (
                  <div className="cp-chip" style={{ color: (body.goal === "bulk" ? trendD < 0.6 : trendD <= 0) ? "var(--success)" : "var(--accent)" }}>
                    {trendD <= 0 ? "−" : "+"}{fr1(Math.abs(trendD))} pt depuis le {shortDate(ref.d)}
                  </div>
                )}
                <div className="cp-fine">Méthode US Navy</div>
              </div>
            </div>
            <div className="cp-scale"><i style={{ left: `calc(${Math.max(0, Math.min(99, pos))}% - 2px)` }} /></div>
            <div className="cp-lbl"><span>Athlète</span><span>Forme</span><span>Moyen</span><span>Élevé</span></div>
            {bfNow != null && weight > 0 ? (
              <div className="cp-lean">
                <div><b>{fr1(weight * (1 - bfNow / 100))} kg</b><span>masse maigre (muscles, os, eau)</span></div>
                <div><b>{fr1((weight * bfNow) / 100)} kg</b><span>masse grasse</span></div>
              </div>
            ) : (
              <p className="cp-fine">Entre ton tour de taille et ton tour de cou pour avoir l'estimation. Le tour de taille doit être plus grand que le tour de cou.</p>
            )}
            {trendD != null && <p style={{ fontSize: 13, fontWeight: 600, margin: "12px 0 0" }}>{G.trend(trendD, trendLean ?? 0)}</p>}
            <p className="cp-fine">Estimation à environ ±3 points : regarde surtout la tendance d'un mois sur l'autre.</p>
          </section>

          <section className="cp-card" aria-label="Mes mesures">
            <h2>Mes mesures</h2>
            <MeasureForm body={body} draft={draft} setDraft={setDraft} setBody={setBody} />
            <button className="cp-btn" style={{ height: 44, fontSize: 14, marginTop: 10 }} onClick={saveMeasures}>{saved ? "Mesures enregistrées" : "Enregistrer les mesures du jour"}</button>
          </section>

          <section className="cp-card" aria-label="Évolution">
            <h2>Évolution</h2>
            <div className="cp-tabs" role="group" aria-label="Courbe affichée">
              {[["bf", "Masse grasse"], ["ws", "Tour de taille"], ["w", "Poids"]].map(([k, l]) => (
                <button key={k} className={chart === k ? "on" : ""} aria-pressed={chart === k} onClick={() => setChart(k)}>{l}</button>
              ))}
            </div>
            <MiniChart points={chartPts} unit={chart === "bf" ? " %" : chart === "ws" ? " cm" : " kg"} />
            <p className="cp-fine">{entries.length} mesure{entries.length > 1 ? "s" : ""} enregistrée{entries.length > 1 ? "s" : ""}. Une par semaine suffit.</p>
          </section>

          <section className="cp-card" aria-label="Protéines">
            <h2>Protéines</h2>
            <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
              <span className="cp-big" style={{ fontSize: 30 }}>{proteinTarget ? `${proteinTarget} g` : "–"}</span>
              <span className="cp-fine" style={{ margin: 0 }}>par jour ({String(G.perKg).replace(".", ",")} g × {fr1(weight || 0)} kg)</span>
            </div>
            <p className="cp-fine">{G.why}</p>
            <p className="cp-fine cp-num">{int(all.p)} g mangés aujourd'hui</p>
            <p className="cp-fine">Repères : un blanc de poulet ≈ 30 g, 3 œufs ≈ 18 g, un shaker de whey ≈ 24 g.</p>
          </section>
        </>
      )}

      {sheet != null && <AddFoodSheet meal={sheet} onAdd={(item) => addItem(sheet, item)} onClose={() => setSheet(null)} />}
    </div>
  );
}
