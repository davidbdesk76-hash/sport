import React, { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { EXTRA_SESSIONS, libId, libNameOf, defaultsFor } from "./library.js";
import { SessionSwapSheet, ExerciseSwapSheet, SwapIcon } from "./swap.jsx";
import EvolutionScreen, { exerciseLoadSeries, summarize, LoadChart } from "./evolution.jsx";
import CorpsView from "./corps.jsx";

// Remplace le stockage propre à Claude par le localStorage du navigateur —
// les données restent sur cet appareil/navigateur, comme une vraie appli web.
const storage = {
  get: async (key) => {
    const value = window.localStorage.getItem(key);
    return value !== null ? { key, value } : null;
  },
  set: async (key, value) => {
    window.localStorage.setItem(key, value);
    return { key, value };
  },
};

const FontLoader = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Archivo+Black&family=Inter:wght@400;500;600;700&family=Roboto+Mono:wght@500;700&family=Caveat:wght@700&display=swap');

    button { transition: transform 0.12s ease, opacity 0.12s ease, filter 0.15s ease; -webkit-tap-highlight-color: transparent; }
    button:active { transform: scale(0.96); }
    button:disabled:active { transform: none; }

    @keyframes modalIn { from { opacity: 0; transform: translateY(10px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
    .modal-pop { animation: modalIn 0.18s ease-out; }

    @keyframes flamePulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.12); } }
    .flame-anim { display: inline-block; animation: flamePulse 1.6s ease-in-out infinite; }

    @keyframes fadeInUp { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }

    @keyframes confettiFall { from { transform: translateY(0) rotate(0deg); opacity: 1; } to { transform: translateY(520px) rotate(360deg); opacity: 0; } }

    /* Sport-themed backdrop: faint running-track lanes, used behind the
       progression chart so "la semaine" doesn't sit on a flat gray card. */
    .track-bg {
      background:
        repeating-linear-gradient(
          -18deg,
          rgba(243,113,33,0.05) 0px,
          rgba(243,113,33,0.05) 2px,
          transparent 2px,
          transparent 26px
        ),
        linear-gradient(160deg, #1E2328 0%, #171A1D 100%);
      border: 1px solid rgba(243,113,33,0.12);
    }

    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-thumb { background: #333A40; border-radius: 3px; }

    @keyframes shimmer { 0% { background-position: -200px 0; } 100% { background-position: 200px 0; } }
    .skeleton {
      background: linear-gradient(90deg, #1C2024 25%, #262B30 37%, #1C2024 63%);
      background-size: 400px 100%;
      animation: shimmer 1.4s ease-in-out infinite;
    }

    @keyframes viewIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
    .view-transition { animation: viewIn 0.22s ease-out; }

    @keyframes ringPop { 0% { transform: scale(0.9); opacity: 0; } 60% { transform: scale(1.05); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
    .ring-pop { animation: ringPop 0.35s ease-out; }

    @keyframes gentlePulse { 0%, 100% { box-shadow: 0 6px 18px rgba(243,113,33,0.25); } 50% { box-shadow: 0 6px 26px rgba(243,113,33,0.5); } }
    .pulse-glow { animation: gentlePulse 1.8s ease-in-out infinite; }

    /* ---- Intro : la barre se charge de disques, puis un grand lever avec flash ---- */
    @keyframes slideInLeft {
      0%   { transform: translateX(-70px); opacity: 0; }
      70%  { transform: translateX(5px); opacity: 1; }
      100% { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideInRight {
      0%   { transform: translateX(70px); opacity: 0; }
      70%  { transform: translateX(-5px); opacity: 1; }
      100% { transform: translateX(0); opacity: 1; }
    }
    .plate-L1, .plate-L2, .plate-L3 { transform-box: fill-box; transform-origin: center; animation: slideInLeft 0.35s ease-out both; }
    .plate-R1, .plate-R2, .plate-R3 { transform-box: fill-box; transform-origin: center; animation: slideInRight 0.35s ease-out both; }
    .plate-L1, .plate-R1 { animation-delay: 0.1s; }
    .plate-L2, .plate-R2 { animation-delay: 0.35s; }
    .plate-L3, .plate-R3 { animation-delay: 0.6s; }

    @keyframes barbellLift {
      0%   { transform: translateY(0); opacity: 1; }
      55%  { transform: translateY(-16px); opacity: 1; }
      75%  { transform: translateY(-16px); opacity: 1; }
      100% { transform: translateY(-32px); opacity: 0; }
    }
    .barbell-lift { transform-box: fill-box; animation: barbellLift 0.9s cubic-bezier(0.34, 1.56, 0.64, 1) both; animation-delay: 1s; }

    @keyframes flashBurst {
      0%, 58% { transform: scale(0.2); opacity: 0; }
      75%     { transform: scale(1); opacity: 0.9; }
      100%    { transform: scale(1.9); opacity: 0; }
    }
    .flash-burst { transform-box: fill-box; transform-origin: center; animation: flashBurst 0.9s ease-out both; animation-delay: 1.05s; }

    @keyframes cestPartiIn { from { opacity: 0; transform: translateX(-50%) translateY(8px) scale(0.9); } to { opacity: 1; transform: translateX(-50%) translateY(0) scale(1); } }
    .cest-parti { opacity: 0; animation: cestPartiIn 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) both; animation-delay: 1.9s; }

    /* ---- Intro v2 : muscle-up à la barre, 3 poses en fondu enchaîné ---- */
    @keyframes poseHang { 0% { opacity: 1; } 42% { opacity: 1; } 58% { opacity: 0; } 100% { opacity: 0; } }
    @keyframes posePull { 0% { opacity: 0; } 42% { opacity: 0; } 58% { opacity: 1; } 82% { opacity: 1; } 96% { opacity: 0; } 100% { opacity: 0; } }
    @keyframes poseLock { 0% { opacity: 0; } 82% { opacity: 0; } 96% { opacity: 1; } 100% { opacity: 1; } }
    .pose-hang { animation: poseHang 1.9s ease-in-out both; }
    .pose-pull { animation: posePull 1.9s ease-in-out both; }
    .pose-lock { animation: poseLock 1.9s ease-in-out both; }

    @keyframes flashBurst2 { 0%, 78% { transform: scale(0.2); opacity: 0; } 92% { transform: scale(1); opacity: 0.9; } 100% { transform: scale(1.8); opacity: 0; } }
    .flash-burst2 { transform-box: fill-box; transform-origin: center; animation: flashBurst2 1.9s ease-out both; }

    @keyframes dotBounce { 0%, 80%, 100% { transform: translateY(0); opacity: 0.4; } 40% { transform: translateY(-6px); opacity: 1; } }
    .splash-dot {
      width: 7px; height: 7px; border-radius: 50%; background: #F37121;
      display: inline-block; animation: dotBounce 1s ease-in-out infinite;
    }
  `}</style>
);

const WEEKDAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

// ---------- Muscle-group tints + pictograms (Lyfta-style small icon per station) ----------
const GROUP_STYLE = {
  "Pecs & Triceps": { tint: "#3A2A24", icon: "bench_flat" },
  "Dos & Biceps": { tint: "#24312F", icon: "cable_high" },
  "Jambes": { tint: "#2B2A3E", icon: "squat_rack" },
  "Épaules": { tint: "#3A2E1E", icon: "dumbbell" },
  "Abdos": { tint: "#2A3324", icon: "plank" },
  "Cardio": { tint: "#3A2420", icon: "cardio" },
};

function Pictogram({ icon, size = 26 }) {
  const common = { width: size, height: size, viewBox: "0 0 40 40", fill: "none" };
  const s = "var(--accent)";
  switch (icon) {
    case "bench_flat": // développé couché — flat bench + barbell
      return (
        <svg {...common}>
          <rect x="8" y="24" width="24" height="6" rx="1.5" stroke={s} strokeWidth="2" />
          <line x1="10" y1="30" x2="10" y2="35" stroke={s} strokeWidth="2" />
          <line x1="30" y1="30" x2="30" y2="35" stroke={s} strokeWidth="2" />
          <line x1="5" y1="16" x2="35" y2="16" stroke={s} strokeWidth="2.5" />
          <circle cx="8" cy="16" r="4" stroke={s} strokeWidth="2" />
          <circle cx="32" cy="16" r="4" stroke={s} strokeWidth="2" />
        </svg>
      );
    case "bench_incline": // développé incliné — angled bench + barbell
      return (
        <svg {...common}>
          <rect x="10" y="18" width="8" height="20" rx="1.5" stroke={s} strokeWidth="2" transform="rotate(-32 10 18)" />
          <line x1="10" y1="34" x2="6" y2="37" stroke={s} strokeWidth="2" />
          <line x1="5" y1="10" x2="35" y2="10" stroke={s} strokeWidth="2.5" />
          <circle cx="8" cy="10" r="3.6" stroke={s} strokeWidth="2" />
          <circle cx="32" cy="10" r="3.6" stroke={s} strokeWidth="2" />
        </svg>
      );
    case "pec_deck": // butterfly — seat + two curved arms
      return (
        <svg {...common}>
          <rect x="16" y="14" width="8" height="18" rx="2" stroke={s} strokeWidth="2" />
          <path d="M16 18 Q6 18 5 28" stroke={s} strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M24 18 Q34 18 35 28" stroke={s} strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <circle cx="5" cy="28" r="2.2" stroke={s} strokeWidth="1.8" />
          <circle cx="35" cy="28" r="2.2" stroke={s} strokeWidth="1.8" />
        </svg>
      );
    case "assisted_dip": // dips assistés — parallel handles + platform
      return (
        <svg {...common}>
          <line x1="12" y1="8" x2="12" y2="26" stroke={s} strokeWidth="2.5" />
          <line x1="28" y1="8" x2="28" y2="26" stroke={s} strokeWidth="2.5" />
          <line x1="9" y1="12" x2="15" y2="12" stroke={s} strokeWidth="2.5" />
          <line x1="25" y1="12" x2="31" y2="12" stroke={s} strokeWidth="2.5" />
          <rect x="13" y="30" width="14" height="4" rx="1.5" stroke={s} strokeWidth="2" />
        </svg>
      );
    case "cable_high": // tirage/extension à la poulie haute
      return (
        <svg {...common}>
          <path d="M8 6 V30 M32 6 V30 M8 6 H32" stroke={s} strokeWidth="2" />
          <circle cx="20" cy="9" r="2.5" stroke={s} strokeWidth="2" />
          <path d="M20 11.5 V22" stroke={s} strokeWidth="2" />
          <path d="M13 22 H27" stroke={s} strokeWidth="2.5" />
          <rect x="14" y="28" width="12" height="4" rx="1" stroke={s} strokeWidth="2" />
        </svg>
      );
    case "cable_low": // rowing à la poulie basse — seated
      return (
        <svg {...common}>
          <line x1="6" y1="20" x2="34" y2="20" stroke={s} strokeWidth="2" />
          <circle cx="7" cy="20" r="2.4" stroke={s} strokeWidth="2" />
          <rect x="16" y="24" width="8" height="6" rx="1.5" stroke={s} strokeWidth="2" />
          <path d="M20 20 L30 13" stroke={s} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M20 20 L28 17" stroke={s} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case "barbell_row": // rowing barre — bent figure over bar
      return (
        <svg {...common}>
          <line x1="6" y1="26" x2="34" y2="26" stroke={s} strokeWidth="2.5" />
          <circle cx="8" cy="26" r="3.6" stroke={s} strokeWidth="2" />
          <circle cx="32" cy="26" r="3.6" stroke={s} strokeWidth="2" />
          <circle cx="20" cy="9" r="3" stroke={s} strokeWidth="2" />
          <path d="M20 12 L18 22" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <path d="M18 22 L20 26" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <path d="M14 15 L26 18" stroke={s} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "squat_rack": // squat — upright rack + bar
      return (
        <svg {...common}>
          <line x1="10" y1="6" x2="10" y2="34" stroke={s} strokeWidth="2" />
          <line x1="30" y1="6" x2="30" y2="34" stroke={s} strokeWidth="2" />
          <line x1="6" y1="16" x2="34" y2="16" stroke={s} strokeWidth="2.5" />
          <circle cx="9" cy="16" r="3.4" stroke={s} strokeWidth="2" />
          <circle cx="31" cy="16" r="3.4" stroke={s} strokeWidth="2" />
        </svg>
      );
    case "leg_press": // presse à cuisses — inclined sled + feet plate
      return (
        <svg {...common}>
          <path d="M6 32 L18 12 L34 18 L28 34 Z" stroke={s} strokeWidth="2" strokeLinejoin="round" />
          <line x1="20" y1="16" x2="24" y2="30" stroke={s} strokeWidth="1.6" />
        </svg>
      );
    case "leg_extension": // leg extension — seated pad + shin roller
      return (
        <svg {...common}>
          <rect x="10" y="10" width="10" height="14" rx="2" stroke={s} strokeWidth="2" />
          <path d="M15 24 L15 30" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <path d="M15 30 L28 30" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <circle cx="30" cy="30" r="3" stroke={s} strokeWidth="2" />
        </svg>
      );
    case "leg_curl": // leg curl — lying pad + heel roller
      return (
        <svg {...common}>
          <rect x="6" y="20" width="18" height="6" rx="2" stroke={s} strokeWidth="2" />
          <path d="M24 23 L32 23" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <path d="M32 23 Q35 23 35 18" stroke={s} strokeWidth="2" strokeLinecap="round" fill="none" />
          <circle cx="35" cy="15" r="2.6" stroke={s} strokeWidth="1.8" />
        </svg>
      );
    case "calf_raise": // mollets — platform + raised heel arrows
      return (
        <svg {...common}>
          <rect x="8" y="26" width="24" height="5" rx="1.5" stroke={s} strokeWidth="2" />
          <path d="M14 26 L14 14" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <path d="M10 18 L14 12 L18 18" stroke={s} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      );
    case "lunge": // fentes — figure lunging
      return (
        <svg {...common}>
          <circle cx="16" cy="8" r="3" stroke={s} strokeWidth="2" />
          <path d="M16 11 L16 19" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <path d="M16 19 L9 30" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <path d="M16 19 L27 24 L24 32" stroke={s} strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M16 13 L24 16" stroke={s} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "leg_raise": // relevé de jambes — hanging bar
      return (
        <svg {...common}>
          <line x1="8" y1="6" x2="32" y2="6" stroke={s} strokeWidth="2.5" />
          <line x1="12" y1="6" x2="12" y2="14" stroke={s} strokeWidth="2" />
          <line x1="28" y1="6" x2="28" y2="14" stroke={s} strokeWidth="2" />
          <circle cx="20" cy="16" r="2.6" stroke={s} strokeWidth="2" />
          <path d="M20 19 L20 24" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <path d="M20 24 L28 20" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <path d="M20 24 L14 20" stroke={s} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "jump_rope": // corde à sauter
      return (
        <svg {...common}>
          <path d="M8 12 Q20 34 32 12" stroke={s} strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <rect x="5" y="8" width="4" height="8" rx="1.5" stroke={s} strokeWidth="1.8" />
          <rect x="31" y="8" width="4" height="8" rx="1.5" stroke={s} strokeWidth="1.8" />
        </svg>
      );
    case "treadmill": // tapis de course
      return (
        <svg {...common}>
          <rect x="6" y="24" width="26" height="6" rx="2" stroke={s} strokeWidth="2" />
          <path d="M28 24 L34 12" stroke={s} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="32" y1="14" x2="34" y2="12" stroke={s} strokeWidth="2" />
        </svg>
      );
    case "elliptical": // vélo elliptique
      return (
        <svg {...common}>
          <circle cx="14" cy="20" r="8" stroke={s} strokeWidth="2" />
          <line x1="14" y1="12" x2="30" y2="10" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <line x1="14" y1="28" x2="30" y2="26" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <line x1="30" y1="10" x2="30" y2="26" stroke={s} strokeWidth="2" />
        </svg>
      );
    case "dumbbell": // haltère — free weight
      return (
        <svg {...common}>
          <line x1="13" y1="20" x2="27" y2="20" stroke={s} strokeWidth="3" />
          <rect x="6" y="14" width="7" height="12" rx="2" stroke={s} strokeWidth="2" />
          <rect x="27" y="14" width="7" height="12" rx="2" stroke={s} strokeWidth="2" />
        </svg>
      );
    case "plank": // gainage — mat + wave
      return (
        <svg {...common}>
          <rect x="6" y="24" width="28" height="6" rx="2" stroke={s} strokeWidth="2" />
          <path d="M11 17 Q15 11 20 17 T29 17" stroke={s} strokeWidth="2" fill="none" />
        </svg>
      );
    case "bodyweight": // burpees / au sol — figure
      return (
        <svg {...common}>
          <circle cx="12" cy="10" r="3" stroke={s} strokeWidth="2" />
          <path d="M12 13 L28 20" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <path d="M17 15.5 L14 26" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <path d="M23 18 L27 27" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <path d="M28 20 L34 15" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <path d="M28 20 L33 25" stroke={s} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    default: // cardio — runner
      return (
        <svg {...common}>
          <circle cx="22" cy="9" r="3.2" stroke={s} strokeWidth="2" />
          <path d="M20 13 L15 22 L20 25 L17 33" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <path d="M20 13 L27 18 L24 26" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <path d="M15 22 L8 25" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <path d="M20 25 L28 30" stroke={s} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
}

// Which pictogram represents the actual machine/equipment for each named exercise.
// Falls back to the muscle group's default icon when an exercise isn't listed
// (e.g. custom exercises the user typed themselves).
const EXERCISE_ICON_MAP = {
  "Développé couché assisté": "bench_flat",
  "Développé couché": "bench_flat",
  "Développé incliné": "bench_incline",
  "Développé incliné haltères": "bench_incline",
  "Butterfly": "pec_deck",
  "Extension triceps": "cable_high",
  "Extension triceps poulie": "cable_high",
  "Barre au front": "cable_high",
  "Dips assisté": "assisted_dip",
  "Dips assistés": "assisted_dip",
  "Dips assistés / australiennes": "assisted_dip",
  "Dips": "assisted_dip",
  "Écarté haltères": "dumbbell",
  "Tirage vertical": "cable_high",
  "Rowing barre": "barbell_row",
  "Tirage horizontal": "cable_low",
  "Curl biceps haltères": "dumbbell",
  "Curl marteau": "dumbbell",
  "Rowing haltère": "dumbbell",
  "Squats": "squat_rack",
  "Presse à cuisses": "leg_press",
  "Leg extension": "leg_extension",
  "Leg curl": "leg_curl",
  "Fentes avant": "lunge",
  "Mollets debout": "calf_raise",
  "Développé militaire haltères": "dumbbell",
  "Élévations latérales": "dumbbell",
  "Élévations frontales": "dumbbell",
  "Oiseau poulie": "cable_low",
  "Gainage planche": "plank",
  "Crunch": "plank",
  "Relevé de jambes": "leg_raise",
  "Gainage latéral": "plank",
  "Corde à sauter": "jump_rope",
  "Vélo elliptique": "elliptical",
  "Course tapis": "treadmill",
  "Burpees": "bodyweight",
  "Mountain climbers": "plank",
  "Russian twist": "plank",
  "Tractions": "cable_high",
  "Tractions assistées / australiennes": "cable_high",
  "Curl supination": "dumbbell",
  "Chest Press": "bench_flat",
  "Pec Fly": "pec_deck",
  "Extension triceps à la poulie": "cable_high",
  "Machine à triceps": "cable_high",
  "Squat": "squat_rack",
  "Leg Curl": "leg_curl",
  "Leg Extension": "leg_extension",
  "Cardio": "cardio",
  "Mobilité légère": "plank",
  "Handstand contre un mur": "bodyweight",
  "Muscle-up": "cable_high",
  "Rowing machine unilatéral": "cable_low",
  "Rowing bas machine": "cable_low",
  "Curl pupitre": "dumbbell",
  "Développé couché barre": "bench_flat",
  "Chest press": "bench_flat",
  "Pec fly": "pec_deck",
  "Extension triceps unilatérale poulie": "cable_high",
  "Pushdown corde": "cable_high",
  "Squat barre": "squat_rack",
  "Presse à cuisses inclinée": "leg_press",
  "Tapis de course": "treadmill",
  "Cardio — 2e appareil": "cardio",
  "Cardio — 3e appareil": "cardio",
  "Crunch contrôlé": "plank",
  "Relevés de genoux": "leg_raise",
  "Reverse crunch": "leg_raise",
  "Dead bug": "plank",
  "Planche avant": "plank",
  "Planche latérale": "plank",
  "Mountain climbers contrôlés": "plank",
  "Toucher de talons alterné": "plank",
  "Hollow hold adapté": "plank",
};

function getExerciseIcon(name, group) {
  return EXERCISE_ICON_MAP[name] || (GROUP_STYLE[group] || {}).icon || "dumbbell";
}

// ---------- Muscles sollicités par exercice (principal + secondaires) ----------
const EXERCISE_MUSCLES = {
  "Développé couché assisté": { primary: ["Grand pectoral"], secondary: ["Triceps", "Deltoïde antérieur"] },
  "Développé couché": { primary: ["Grand pectoral"], secondary: ["Triceps", "Deltoïde antérieur"] },
  "Développé incliné": { primary: ["Haut des pectoraux"], secondary: ["Deltoïde antérieur", "Triceps"] },
  "Développé incliné haltères": { primary: ["Haut des pectoraux"], secondary: ["Deltoïde antérieur", "Triceps"] },
  "Butterfly": { primary: ["Grand pectoral (fibres internes)"], secondary: ["Deltoïde antérieur"] },
  "Extension triceps": { primary: ["Triceps"], secondary: [] },
  "Extension triceps poulie": { primary: ["Triceps"], secondary: [] },
  "Barre au front": { primary: ["Triceps"], secondary: [] },
  "Dips assisté": { primary: ["Triceps", "Bas des pectoraux"], secondary: ["Deltoïde antérieur"] },
  "Dips assistés": { primary: ["Triceps", "Bas des pectoraux"], secondary: ["Deltoïde antérieur"] },
  "Dips assistés / australiennes": { primary: ["Triceps", "Bas des pectoraux", "Grand dorsal"], secondary: ["Deltoïde antérieur", "Biceps"] },
  "Dips": { primary: ["Triceps", "Bas des pectoraux"], secondary: ["Deltoïde antérieur"] },
  "Écarté haltères": { primary: ["Grand pectoral"], secondary: ["Deltoïde antérieur"] },
  "Tirage vertical": { primary: ["Grand dorsal"], secondary: ["Biceps", "Trapèzes"] },
  "Rowing barre": { primary: ["Grand dorsal", "Trapèzes"], secondary: ["Biceps"] },
  "Tirage horizontal": { primary: ["Grand dorsal", "Trapèzes moyen"], secondary: ["Biceps"] },
  "Curl biceps haltères": { primary: ["Biceps"], secondary: ["Avant-bras"] },
  "Curl marteau": { primary: ["Biceps", "Brachial"], secondary: ["Avant-bras"] },
  "Rowing haltère": { primary: ["Grand dorsal"], secondary: ["Biceps", "Trapèzes"] },
  "Squats": { primary: ["Quadriceps", "Fessiers"], secondary: ["Ischio-jambiers", "Gainage"] },
  "Presse à cuisses": { primary: ["Quadriceps"], secondary: ["Fessiers"] },
  "Leg extension": { primary: ["Quadriceps"], secondary: [] },
  "Leg curl": { primary: ["Ischio-jambiers"], secondary: [] },
  "Fentes avant": { primary: ["Quadriceps", "Fessiers"], secondary: ["Ischio-jambiers"] },
  "Mollets debout": { primary: ["Mollets"], secondary: [] },
  "Développé militaire haltères": { primary: ["Deltoïde antérieur", "Deltoïde moyen"], secondary: ["Triceps"] },
  "Élévations latérales": { primary: ["Deltoïde moyen"], secondary: [] },
  "Élévations frontales": { primary: ["Deltoïde antérieur"], secondary: [] },
  "Oiseau poulie": { primary: ["Deltoïde postérieur"], secondary: ["Trapèzes"] },
  "Gainage planche": { primary: ["Transverse", "Grand droit"], secondary: ["Lombaires"] },
  "Crunch": { primary: ["Grand droit (abdos)"], secondary: [] },
  "Relevé de jambes": { primary: ["Abdos bas"], secondary: ["Fléchisseurs de hanche"] },
  "Gainage latéral": { primary: ["Obliques"], secondary: ["Transverse"] },
  "Corde à sauter": { primary: ["Mollets"], secondary: ["Cardio"] },
  "Vélo elliptique": { primary: ["Quadriceps", "Ischio-jambiers"], secondary: ["Cardio"] },
  "Course tapis": { primary: ["Quadriceps", "Mollets"], secondary: ["Cardio"] },
  "Burpees": { primary: ["Full body"], secondary: ["Cardio"] },
  "Mountain climbers": { primary: ["Abdos", "Transverse"], secondary: ["Cardio", "Épaules"] },
  "Russian twist": { primary: ["Obliques"], secondary: ["Transverse"] },
  "Tractions": { primary: ["Grand dorsal"], secondary: ["Biceps", "Trapèzes"] },
  "Tractions assistées / australiennes": { primary: ["Grand dorsal"], secondary: ["Biceps", "Trapèzes"] },
  "Curl supination": { primary: ["Biceps"], secondary: ["Avant-bras"] },
  "Chest Press": { primary: ["Grand pectoral"], secondary: ["Triceps", "Deltoïde antérieur"] },
  "Pec Fly": { primary: ["Grand pectoral"], secondary: [] },
  "Extension triceps à la poulie": { primary: ["Triceps"], secondary: [] },
  "Machine à triceps": { primary: ["Triceps"], secondary: [] },
  "Squat": { primary: ["Quadriceps", "Fessiers"], secondary: ["Ischio-jambiers", "Gainage"] },
  "Leg Curl": { primary: ["Ischio-jambiers"], secondary: [] },
  "Leg Extension": { primary: ["Quadriceps"], secondary: [] },
  "Mobilité légère": { primary: ["Mobilité articulaire"], secondary: [] },
  "Handstand contre un mur": { primary: ["Épaules", "Triceps"], secondary: ["Gainage", "Trapèzes"] },
  "Muscle-up": { primary: ["Grand dorsal", "Triceps"], secondary: ["Biceps", "Pectoraux", "Gainage"] },
  "Rowing machine unilatéral": { primary: ["Grand dorsal", "Trapèzes moyen"], secondary: ["Biceps", "Deltoïde postérieur"] },
  "Rowing bas machine": { primary: ["Grand dorsal", "Trapèzes moyen"], secondary: ["Biceps"] },
  "Curl pupitre": { primary: ["Biceps"], secondary: ["Brachial"] },
  "Développé couché barre": { primary: ["Grand pectoral"], secondary: ["Triceps", "Deltoïde antérieur"] },
  "Chest press": { primary: ["Grand pectoral"], secondary: ["Triceps", "Deltoïde antérieur"] },
  "Pec fly": { primary: ["Grand pectoral"], secondary: ["Deltoïde antérieur"] },
  "Extension triceps unilatérale poulie": { primary: ["Triceps"], secondary: [] },
  "Pushdown corde": { primary: ["Triceps"], secondary: [] },
  "Squat barre": { primary: ["Quadriceps", "Fessiers"], secondary: ["Ischio-jambiers", "Gainage"] },
  "Presse à cuisses inclinée": { primary: ["Quadriceps", "Fessiers"], secondary: ["Ischio-jambiers"] },
  "Tapis de course": { primary: ["Quadriceps", "Mollets"], secondary: ["Cardio"] },
  "Cardio — 2e appareil": { primary: ["Cardio"], secondary: [] },
  "Cardio — 3e appareil": { primary: ["Cardio"], secondary: [] },
  "Crunch contrôlé": { primary: ["Grand droit (abdos)"], secondary: [] },
  "Relevés de genoux": { primary: ["Abdos bas"], secondary: ["Fléchisseurs de hanche"] },
  "Reverse crunch": { primary: ["Abdos bas"], secondary: ["Grand droit (abdos)"] },
  "Dead bug": { primary: ["Transverse", "Grand droit"], secondary: ["Lombaires"] },
  "Planche avant": { primary: ["Transverse", "Grand droit"], secondary: ["Lombaires"] },
  "Planche latérale": { primary: ["Obliques"], secondary: ["Transverse"] },
  "Mountain climbers contrôlés": { primary: ["Abdos", "Transverse"], secondary: ["Cardio", "Épaules"] },
  "Toucher de talons alterné": { primary: ["Obliques"], secondary: ["Grand droit (abdos)"] },
  "Hollow hold adapté": { primary: ["Grand droit (abdos)", "Transverse"], secondary: ["Fléchisseurs de hanche"] },
};

const GROUP_FALLBACK_MUSCLES = {
  "Pecs & Triceps": { primary: ["Pectoraux"], secondary: ["Triceps"] },
  "Dos & Biceps": { primary: ["Grand dorsal"], secondary: ["Biceps"] },
  "Jambes": { primary: ["Quadriceps", "Fessiers"], secondary: ["Ischio-jambiers"] },
  "Épaules": { primary: ["Deltoïdes"], secondary: [] },
  "Abdos": { primary: ["Abdominaux"], secondary: [] },
  "Cardio": { primary: ["Cardio"], secondary: [] },
};

function getExerciseMuscles(name, group) {
  return EXERCISE_MUSCLES[name] || GROUP_FALLBACK_MUSCLES[group] || { primary: [], secondary: [] };
}

function MachineThumb({ group, name, size = 40 }) {
  const style = GROUP_STYLE[group] || { tint: "var(--surface-raised)", icon: "dumbbell" };
  const icon = name ? getExerciseIcon(name, group) : style.icon;
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size >= 34 ? 10 : "50%",
        background: style.tint,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <Pictogram icon={icon} size={Math.round(size * 0.6)} />
    </div>
  );
}

// ---------- Exercise library, grouped by muscle group ----------
const EXERCISE_LIBRARY = {
  "Pecs & Triceps": ["Dips", "Développé couché barre", "Chest press", "Pec fly", "Extension triceps unilatérale poulie", "Pushdown corde", "Développé couché assisté", "Développé incliné", "Butterfly", "Extension triceps", "Dips assisté", "Écarté haltères"],
  "Dos & Biceps": ["Tractions", "Rowing machine unilatéral", "Rowing bas machine", "Curl pupitre", "Tirage vertical", "Rowing barre", "Tirage horizontal", "Curl biceps haltères", "Curl marteau", "Rowing haltère"],
  "Jambes": ["Squat barre", "Presse à cuisses inclinée", "Squats", "Presse à cuisses", "Leg extension", "Leg curl", "Fentes avant", "Mollets debout"],
  "Épaules": ["Développé militaire haltères", "Élévations latérales", "Élévations frontales", "Oiseau poulie"],
  "Abdos": ["Gainage planche", "Crunch", "Relevé de jambes", "Gainage latéral"],
  "Cardio": ["Corde à sauter", "Vélo elliptique", "Course tapis", "Burpees"],
};

// ---------- Semaine par défaut : le cycle 2 du PDF (défini plus bas) ----------
// (fonction pour pouvoir utiliser NATHAN_PROGRAM, déclaré après)
const getDefaultProgram = () => NATHAN_PROGRAM.map((b) => ({ ...b, exercises: b.exercises.map((ex) => ({ ...ex })) }));

// ---------- Programme de Nathan — CYCLE 2 (PDF "Programme cycle deux") ----------
// Cycle de 8 semaines, 4 séances : Lundi Pull, Mercredi Push, Jeudi Jambes,
// Samedi Cardio/Abdos (repos mardi, vendredi et dimanche, comme avant). Les exercices déjà présents au cycle 1 gardent le même
// id (n1, n2…) pour que l'historique des charges continue sans coupure.
const PROGRAM_CYCLE = 2;
// Révision du programme installé sur les téléphones : à augmenter à chaque
// changement des programmes intégrés pour qu'ils soient remplacés une fois.
const PROGRAM_REVISION = 5;
const PRIORITY_RULE = "Plus de 12 reps propres sur les 4 séries = +2,5 kg de lest ; 8 à 12 = garder le même lest ; moins de 8 = retirer 2,5 kg.";
const LOAD_RULE = "Les 4 séries au-dessus de 12 reps propres → augmenter la charge. Sous 8 reps → la baisser.";
// simple: true → pas de tableau, juste un bouton "Valider".
const MUSCLE_UP = { name: "Muscle-up", sets: 1, reps: "Technique", rest: "—", simple: true, note: "Au début de la séance, après l'échauffement. Pratique technique, sans aller à l'épuisement." };

const NATHAN_INFO = {
  title: "Programme de NathanFourmi — Cycle 2",
  cycle: "Cycle de 8 semaines • 4 séances par semaine",
  objectif: "Hypertrophie, force et progression en calisthénie (muscle-up).",
  consignes: [
    { label: "Séries", text: "4 séries de travail par exercice, 8 à 12 répétitions. Les séries d'échauffement ne comptent pas." },
    { label: "Progression", text: "Quand les 4 séries dépassent 12 répétitions propres, augmente la charge. Si tu passes sous 8 répétitions, baisse-la." },
    { label: "Repos", text: "1 min 30 à 2 min. Prends plus de temps si nécessaire pour récupérer et garder une bonne technique." },
    { label: "Technique", text: "Priorité à l'amplitude maîtrisée, à la posture et aux répétitions propres. Tu peux envoyer des vidéos pour vérifier ta posture." },
    { label: "Tractions et dips", text: "4 séries en priorité après l'échauffement. " + PRIORITY_RULE + " Lest seulement une fois le mouvement strict bien maîtrisé." },
    { label: "Muscle-up", text: "2 à 3 fois par semaine, au début des séances Pull et Cardio/Abdos. 10 à 15 minutes de technique, sans aller à l'épuisement." },
    { label: "Douleur", text: "Si une douleur apparaît, arrête l'exercice et adapte-le. Ne sacrifie jamais la technique pour augmenter la charge." },
  ],
};

const NATHAN_PROGRAM = [
  {
    id: "nathan-1",
    weekday: "Lundi",
    group: "Dos & Biceps",
    nathan: true,
    cycle: PROGRAM_CYCLE,
    exercises: [
      { id: "n-mu-1", ...MUSCLE_UP },
      { id: "n1", name: "Tractions", sets: 4, reps: "8-12", rest: "1 min 30", note: "Priorité de la séance. Moins de 5 tractions strictes : utilise un élastique. " + PRIORITY_RULE },
      { id: "n2", name: "Tirage vertical", sets: 4, reps: "8-12", rest: "1 min 30", note: LOAD_RULE },
      { id: "n2-row-uni", name: "Rowing machine unilatéral", sets: 4, reps: "8-12", rest: "1 min 30", note: "Rowing horizontal à la machine, un bras après l'autre. " + LOAD_RULE },
      { id: "n2-row-bas", name: "Rowing bas machine", sets: 4, reps: "8-12", rest: "1 min 30", note: LOAD_RULE },
      { id: "n2-curl-pupitre", name: "Curl pupitre", sets: 4, reps: "8-12", rest: "1 min 30", note: LOAD_RULE },
      { id: "n5", name: "Curl marteau", sets: 4, reps: "8-12", rest: "1 min 30", note: "Ou curl à la poulie avec barre. " + LOAD_RULE },
    ],
  },
  {
    id: "nathan-2",
    weekday: "Mercredi",
    group: "Pecs & Triceps",
    nathan: true,
    cycle: PROGRAM_CYCLE,
    exercises: [
      { id: "n6", name: "Dips", sets: 4, reps: "8-12", rest: "1 min 30", note: "Priorité de la séance. Commence au poids du corps ou avec assistance si nécessaire. " + PRIORITY_RULE },
      { id: "n7", name: "Développé couché barre", sets: 4, reps: "8-12", rest: "1 min 30", note: LOAD_RULE },
      { id: "n8", name: "Chest press", sets: 4, reps: "8-12", rest: "1 min 30", note: "Classique OU inclinée — une seule des deux. " + LOAD_RULE },
      { id: "n9", name: "Pec fly", sets: 4, reps: "8-12", rest: "1 min 30", note: LOAD_RULE },
      { id: "n10", name: "Extension triceps unilatérale poulie", sets: 4, reps: "8-12", rest: "1 min 30", note: LOAD_RULE },
      { id: "n2-pushdown", name: "Pushdown corde", sets: 4, reps: "8-12", rest: "1 min 30", note: "Ou extension au-dessus de la tête. " + LOAD_RULE },
    ],
  },
  {
    id: "nathan-3",
    weekday: "Jeudi",
    group: "Jambes",
    nathan: true,
    cycle: PROGRAM_CYCLE,
    exercises: [
      { id: "n12", name: "Squat barre", sets: 4, reps: "8-12", rest: "1 min 30", note: LOAD_RULE },
      { id: "n13", name: "Presse à cuisses inclinée", sets: 4, reps: "8-12", rest: "1 min 30", note: "Machine au fond de la salle. " + LOAD_RULE },
      { id: "n14", name: "Leg curl", sets: 4, reps: "8-12", rest: "1 min 30", note: LOAD_RULE },
      { id: "n15", name: "Leg extension", sets: 4, reps: "8-12", rest: "1 min 30", note: "Seulement si indolore. En cas de douleur : arrête et remplace par des fentes — plus de 15 fentes par jambe et par série, kettlebell possible si le mouvement est parfaitement maîtrisé et sans douleur." },
    ],
  },
  {
    id: "nathan-4",
    weekday: "Samedi",
    group: "Cardio",
    nathan: true,
    cycle: PROGRAM_CYCLE,
    exercises: [
      { id: "n-mu-4", ...MUSCLE_UP },
      { id: "n2-tapis", name: "Tapis de course", sets: 1, reps: "20 min", rest: "—", note: "Cardio : 3 appareils, 20 minutes chacun. On commence par le tapis en course à pied." },
      { id: "n2-cardio2", name: "Cardio — 2e appareil", sets: 1, reps: "20 min", rest: "—", note: "Au choix : rameur, vélo, vélo elliptique ou stepper." },
      { id: "n2-cardio3", name: "Cardio — 3e appareil", sets: 1, reps: "20 min", rest: "—", note: "Au choix : rameur, vélo, vélo elliptique ou stepper (un autre que le 2e)." },
      { id: "n2-ab1", name: "Crunch contrôlé", sets: 2, reps: "45s", rest: "15s", note: "Circuit abdos : 9 exercices au poids du corps, 45 s de travail, 15 s pour changer. 2 tours (environ 18 min), un 3e tour possible si la technique reste propre." },
      { id: "n2-ab2", name: "Relevés de genoux", sets: 2, reps: "45s", rest: "15s", note: "Au sol ou suspendu." },
      { id: "n2-ab3", name: "Reverse crunch", sets: 2, reps: "45s", rest: "15s" },
      { id: "n2-ab4", name: "Dead bug", sets: 2, reps: "45s", rest: "15s" },
      { id: "n2-ab5", name: "Planche avant", sets: 2, reps: "45s", rest: "15s" },
      { id: "n2-ab6", name: "Planche latérale", sets: 2, reps: "45s", rest: "15s", note: "Des deux côtés." },
      { id: "n2-ab7", name: "Mountain climbers contrôlés", sets: 2, reps: "45s", rest: "15s" },
      { id: "n2-ab8", name: "Toucher de talons alterné", sets: 2, reps: "45s", rest: "15s" },
      { id: "n2-ab9", name: "Hollow hold adapté", sets: 2, reps: "45s", rest: "15s" },
    ],
  },
];

// ---------- Programme de David — CYCLE 2 : mêmes séances que le PDF ----------
// Les exercices déjà présents au cycle 1 de David gardent leur id (d1, d2…)
// pour que son historique des charges continue.
const DAVID_INFO = {
  ...NATHAN_INFO,
  title: "Programme de DavidFourmi — Cycle 2",
  consignes: [
    ...NATHAN_INFO.consignes,
    { label: "Note", text: "Le squat barre est retiré du programme (sécurité du dos)." },
  ],
};

// Exercices du PDF retirés pour David (sécurité du dos) : le squat barre.
const DAVID_EXCLUDED = ["n12"];

const DAVID_ID_MAP = { n1: "d1", n2: "d2", n5: "d5", n6: "d6", n7: "d7", n8: "d8", n9: "d9", n10: "d10", n13: "d12", n14: "d13", n15: "d14" };

const DAVID_PROGRAM = NATHAN_PROGRAM.map((block, i) => {
  const { nathan, ...rest } = block;
  return {
    ...rest,
    id: `david-${i + 1}`,
    david: true,
    exercises: block.exercises
      .filter((ex) => !DAVID_EXCLUDED.includes(ex.id))
      .map((ex) => ({ ...ex, id: DAVID_ID_MAP[ex.id] || ex.id.replace(/^n/, "d") })),
  };
});

const STORAGE_KEY_PROGRAM = "program:v3";
const STORAGE_KEY_LOGS = "logs:v3";
const STORAGE_KEY_PROGRESS = "progress:v3";
const STORAGE_KEY_WEIGHTS = "weights:v3"; // poids actuellement affiché par exercice
const STORAGE_KEY_WEIGHTLOGS = "weightlogs:v3"; // historique { exId: [{date, weight}] }
const STORAGE_KEY_VALIDATED = "validated:v3"; // dates ["2026-08-13", ...] où la séance a été validée
const STORAGE_KEY_NOTES = "notes:v3"; // { "2026-08-13": "texte" }
const STORAGE_KEY_REMINDERS = "reminders:v3"; // { enabled: true }
const STORAGE_KEY_MILESTONE = "milestone:v3"; // plus haut palier de streak déjà célébré
const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 200, 365];
const STORAGE_KEY_MEMBER_CODE = "member-code:v1"; // code d'invitation de la personne sur cet appareil
const STORAGE_KEY_ADMIN_SESSION = "admin-session:v1"; // jeton de session admin (Supabase Auth)
const STORAGE_KEY_PROGRAM_CYCLE = "program-cycle:v1"; // dernier cycle de programme appliqué
const STORAGE_KEY_FROZEN = "frozen:v1"; // jours gelés ["2026-11-05", ...] — comptent pour la flamme
const FREEZES_PER_MONTH = 2; // nombre de gels autorisés par mois
const STORAGE_KEY_DAY_SWAPS = "day-swaps:v1"; // { "2026-12-25": { session: "extra-bras"|blockId|null, ex: { exId: "Curl incliné" } } }
const STORAGE_KEY_SERIES = "series:v1"; // { "2026-11-02": { exId: [{ reps: "12", kg: "25", done: true }, ...] } }
const STORAGE_KEY_WATER = "water:v1"; // { "2026-09-12": 3 } — nombre de gourdes de 500ml par jour
const WATER_GOAL_BOTTLES = 4; // 4 × 500ml = 2L par jour
const WATER_BOTTLE_ML = 500;

// ---------- Config Supabase (à remplir avec ton propre projet, voir guide) ----------
// Remplace ces deux valeurs par celles de ton projet Supabase (Project Settings
// → API). L'URL et la clé "anon" sont publiques par conception — c'est la
// sécurité RLS côté Supabase qui protège les écritures, pas ces valeurs.
const SUPABASE_URL = "https://gfdqhklgqeuqjgtxnqaw.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_RbnOmyyrGgAkxp8orYaWGw_vGqhJx1c";
const SUPABASE_CONFIGURED = !SUPABASE_URL.includes("TON-PROJET") && !SUPABASE_ANON_KEY.includes("TA_CLE_ANON");

async function supabaseRequest(path, { method = "GET", body, token, headers = {} } = {}) {
  const res = await fetch(`${SUPABASE_URL}${path}`, {
    method,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token || SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(errText || `Erreur ${res.status}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function supabaseLogin(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || data.msg || "Connexion refusée");
  return data; // { access_token, refresh_token, expires_in, ... }
}

// Renouvelle la session admin avec le refresh_token (le jeton d'accès
// Supabase n'est valable qu'une heure).
async function supabaseRefresh(refreshToken) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) throw new Error("Session expirée — reconnecte-toi.");
  return data;
}

// Ne garde que ce qui est utile de la réponse Supabase, avec l'heure
// d'expiration en millisecondes.
function toAdminSession(data) {
  const expiresAt = data.expires_at ? data.expires_at * 1000 : Date.now() + (data.expires_in || 3600) * 1000;
  return { access_token: data.access_token, refresh_token: data.refresh_token, expires_at: expiresAt };
}

async function supabaseUploadPdf(file, token) {
  const path = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_")}`;
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/programmes/${path}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": file.type || "application/pdf",
    },
    body: file,
  });
  if (!res.ok) throw new Error("Échec de l'envoi du PDF");
  return `${SUPABASE_URL}/storage/v1/object/public/programmes/${path}`;
}

// "27,5" → 27.5 ; vide ou invalide → 0
function toNumber(v) {
  const n = parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

// Exercice chronométré (gainage, cardio, mobilité…) : on note une durée,
// pas des reps + kg.
function isTimedExercise(ex) {
  return /\d\s*(min|s)\b/i.test(String(ex.reps || ""));
}

// ---------- Historique des séries ----------
function rowHasData(r) {
  return !!(r && (r.done || r.reps || r.kg));
}

// Séances passées d'un exercice, de la plus récente à la plus ancienne.
function pastSessionsFor(seriesLogs, exId, beforeIso = todayISO()) {
  return Object.keys(seriesLogs || {})
    .filter((d) => d < beforeIso)
    .sort()
    .reverse()
    .map((date) => ({ date, rows: (seriesLogs[date] || {})[exId] || [] }))
    .filter((s) => s.rows.some(rowHasData));
}

// Volume total d'une journée (tous exercices confondus).

function formatKgFR(v) {
  return String(v || "").replace(".", ",");
}

// "12 × 25" (ou "12" sans charge, ou la durée pour un exercice chronométré)
function formatSetRow(r) {
  if (!r || (!r.reps && !r.kg)) return r && r.done ? "fait" : "—";
  if (r.reps && r.kg) return `${r.reps} × ${formatKgFR(r.kg)}`;
  return r.reps ? String(r.reps) : `${formatKgFR(r.kg)} kg`;
}

function shortDateFR(iso) {
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }).replace(".", "");
}


// Superset : l'exercice est-il relié au suivant / au précédent ?
const SUPERSET_REST = "2 min"; // repos après le dernier exercice d'un superset
function supersetLinks(exercises, idx) {
  const ex = exercises[idx];
  const next = exercises[idx + 1];
  const prev = exercises[idx - 1];
  return {
    withNext: !!(ex && ex.superset && next && next.superset === ex.superset),
    withPrev: !!(ex && ex.superset && prev && prev.superset === ex.superset),
  };
}

function makeInviteCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function parseRepsNumber(reps) {
  if (!reps) return null;
  const m = String(reps).match(/\d+/);
  return m ? Number(m[0]) : null;
}

// Convertit un temps de repos texte ("1 min 30", "20s", "90") en secondes.
// Renvoie null si aucun repos n'est applicable (ex. "—" ou absent).
function parseRestSeconds(rest) {
  if (!rest || rest === "—") return null;
  const str = String(rest);
  let total = 0;
  const minM = str.match(/(\d+)\s*min/);
  if (minM) total += parseInt(minM[1], 10) * 60;
  const secAfterMin = str.match(/min\D*(\d+)/);
  if (minM && secAfterMin) total += parseInt(secAfterMin[1], 10);
  else if (!minM) {
    const secM = str.match(/(\d+)\s*s\b/);
    if (secM) total += parseInt(secM[1], 10);
    else {
      const bare = str.match(/^(\d+)$/);
      if (bare) total += parseInt(bare[1], 10);
    }
  }
  return total > 0 ? total : null;
}

function uid() {
  return Math.random().toString(36).slice(2, 9);
}
// Date "AAAA-MM-JJ" en heure LOCALE du téléphone (et non en UTC) : sinon,
// entre minuit et 1 h (2 h l'été), l'appli croyait être encore la veille.
function localISO(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function todayISO() {
  return localISO(new Date());
}

// Affiche une notification. Sur Android, "new Notification()" est interdit :
// il faut passer par le service worker (showNotification).
async function showAppNotification(title, options = {}) {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const opts = { icon: "/icon-192.png", badge: "/icon-192.png", ...options };
    if ("serviceWorker" in navigator) {
      const reg =
        (await navigator.serviceWorker.getRegistration()) ||
        (await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 3000))]));
      if (reg && reg.showNotification) {
        await reg.showNotification(title, opts);
        return;
      }
    }
    new Notification(title, opts);
  } catch (e) {}
}
function todayWeekdayFR() {
  const idx = (new Date().getDay() + 6) % 7;
  return WEEKDAYS[idx];
}

// ---------- Month helpers, for the "Sept. 2026 / Oct. 2026..." progression view ----------
const MONTH_LABELS = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];

function monthKey(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// Collapses a raw {date, weight} history into one point per calendar month
// (keeping the latest weight logged that month), labelled with the real
// month name so it's immediately readable ("Sept. 2026").
function weeklySeries(history) {
  // Un point par séance (la charge enregistrée ce jour-là), 12 dernières.
  const byDate = new Map();
  for (const h of [...history].sort((x, y) => (x.date < y.date ? -1 : 1))) {
    if (h.weight > 0) byDate.set(h.date, { ...h });
  }
  return Array.from(byDate.values())
    .slice(-12)
    .map((h) => ({ ...h, label: shortDateFR(h.date) }));
}

// ---------- Logo de l'application ----------
// Un halo flamme + barre de musculation stylisée, dans le même esprit que
// les pictogrammes de l'app : trait net, teinte accent, fond sombre en badge.
// ---------- Décor de fond, présent sur tout l'écran ----------
// Un motif discret d'haltères et de flammes qui se répète, très peu opaque,
// pour que l'appli ne paraisse jamais vide — quel que soit l'écran affiché.
function DecorBackground() {
  return (
    <svg
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%", zIndex: 0, pointerEvents: "none" }}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <pattern id="decorPattern" width="140" height="140" patternUnits="userSpaceOnUse" patternTransform="rotate(8)">
          <g stroke="var(--accent)" fill="none" strokeWidth="2" opacity="0.05">
            <line x1="15" y1="30" x2="45" y2="30" strokeWidth="3" strokeLinecap="round" />
            <rect x="8" y="24" width="8" height="12" rx="2" fill="var(--accent)" stroke="none" />
            <rect x="44" y="24" width="8" height="12" rx="2" fill="var(--accent)" stroke="none" />
          </g>
          <path
            d="M100 90 C104 96 107 100 107 105 C107 110 103 114 100 114 C97 114 93 110 93 105 C93 102 95 100 97 97 C97 100 99 101 99 99 C99 96 98 94 100 90 Z"
            fill="var(--accent)"
            opacity="0.05"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#decorPattern)" />
    </svg>
  );
}

function AppLogo({ size = 64 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <defs>
        <linearGradient id="logoGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--accent)" />
          <stop offset="100%" stopColor="var(--accent-dark)" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="92" height="92" rx="24" fill="#15181B" stroke="url(#logoGrad)" strokeWidth="3" />
      {/* barre de musculation en arc de cercle, portée par la flamme */}
      <g>
        <circle cx="27" cy="50" r="10" fill="none" stroke="url(#logoGrad)" strokeWidth="5" />
        <circle cx="73" cy="50" r="10" fill="none" stroke="url(#logoGrad)" strokeWidth="5" />
        <line x1="37" y1="50" x2="63" y2="50" stroke="url(#logoGrad)" strokeWidth="6" strokeLinecap="round" />
      </g>
      {/* flamme au centre, symbole de la série/streak */}
      <path
        d="M50 27 C56 35 60 40 60 47 C60 54 55 59 50 59 C45 59 40 54 40 47 C40 43 42 40 45 36 C45 41 48 42 48 39 C48 35 46 32 50 27 Z"
        fill="url(#logoGrad)"
      />
    </svg>
  );
}

// Variante 2 : badge hexagonal avec un biceps flexé en silhouette pleine —
// écho direct de l'animation du splash, mais simplifié pour rester lisible
// en petit format dans l'en-tête.
function AppLogoDumbbell({ size = 64 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <defs>
        <linearGradient id="logoGrad2" x1="20" y1="30" x2="80" y2="70" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFDBA3" />
          <stop offset="45%" stopColor="var(--accent)" />
          <stop offset="100%" stopColor="var(--accent-dark)" />
        </linearGradient>
        <linearGradient id="plateGrad" x1="0" y1="0" x2="1" y2="1" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E8ECEF" />
          <stop offset="55%" stopColor="#AFB6BC" />
          <stop offset="100%" stopColor="#6B7278" />
        </linearGradient>
        <radialGradient id="badgeGlow" cx="45%" cy="35%" r="65%">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.16" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
        <filter id="armShadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="2" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.35" />
        </filter>
      </defs>

      {/* badge hexagonal, avec une légère lueur interne */}
      <path d="M50 3 L92 26 V74 L50 97 L8 74 V26 Z" fill="#15181B" stroke="url(#logoGrad2)" strokeWidth="3.5" />
      <path d="M50 7 L88 28 V72 L50 93 L12 72 V28 Z" fill="url(#badgeGlow)" />

      {/* haltère centré */}
      <g filter="url(#armShadow)">
        {/* barre centrale */}
        <rect x="30" y="45" width="40" height="10" rx="3" fill="url(#logoGrad2)" />
        {/* manchons */}
        <rect x="24" y="41" width="8" height="18" rx="2.5" fill="url(#logoGrad2)" />
        <rect x="68" y="41" width="8" height="18" rx="2.5" fill="url(#logoGrad2)" />
        {/* disques, dégradé chromé */}
        <rect x="12" y="28" width="14" height="44" rx="6" fill="url(#plateGrad)" stroke="#4A4F54" strokeWidth="1.5" />
        <rect x="74" y="28" width="14" height="44" rx="6" fill="url(#plateGrad)" stroke="#4A4F54" strokeWidth="1.5" />
      </g>

      {/* reliefs : reflets sur la barre et les disques */}
      <rect x="34" y="47" width="32" height="2.5" rx="1.2" fill="#FFF3DD" opacity="0.4" />
      <rect x="15" y="32" width="4" height="14" rx="2" fill="#FFFFFF" opacity="0.45" />
      <rect x="77" y="32" width="4" height="14" rx="2" fill="#FFFFFF" opacity="0.45" />
    </svg>
  );
}

// ---------- Écran de lancement ----------
// Bras stylisé qui fait un curl : avant-bras plié progressivement autour du
// coude, biceps qui gonfle en même temps — l'animation d'intro de l'app.
// Une barre de musculation qui se charge de disques un par un, de chaque
// côté, avant un grand lever final avec un flash d'énergie.
function BarbellLoadLogo({ size = 140 }) {
  return (
    <svg width={size * 2.2} height={size} viewBox="0 0 300 140" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E8ECEF" />
          <stop offset="50%" stopColor="#AFB6BC" />
          <stop offset="100%" stopColor="#6B7278" />
        </linearGradient>
        <linearGradient id="plateGrad2" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#3A3F44" />
          <stop offset="100%" stopColor="#17191C" />
        </linearGradient>
        <radialGradient id="flashGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.9" />
          <stop offset="60%" stopColor="var(--accent)" stopOpacity="0.25" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* flash d'énergie au moment du lever */}
      <circle className="flash-burst" cx="150" cy="65" r="70" fill="url(#flashGrad)" />

      {/* toute la barre se soulève d'un coup à la fin */}
      <g className="barbell-lift">
        {/* barre centrale */}
        <rect x="90" y="60" width="120" height="10" rx="4" fill="url(#barGrad)" />

        {/* disques côté gauche, du plus petit (proche centre) au plus grand */}
        <rect className="plate-L1" x="76" y="42" width="14" height="46" rx="4" fill="url(#plateGrad2)" stroke="var(--accent)" strokeWidth="1.5" />
        <rect className="plate-L2" x="58" y="35" width="16" height="60" rx="4" fill="url(#plateGrad2)" stroke="var(--accent)" strokeWidth="1.5" />
        <rect className="plate-L3" x="38" y="28" width="18" height="74" rx="5" fill="url(#plateGrad2)" stroke="var(--accent)" strokeWidth="1.5" />

        {/* disques côté droit, symétrique */}
        <rect className="plate-R1" x="210" y="42" width="14" height="46" rx="4" fill="url(#plateGrad2)" stroke="var(--accent)" strokeWidth="1.5" />
        <rect className="plate-R2" x="226" y="35" width="16" height="60" rx="4" fill="url(#plateGrad2)" stroke="var(--accent)" strokeWidth="1.5" />
        <rect className="plate-R3" x="244" y="28" width="18" height="74" rx="5" fill="url(#plateGrad2)" stroke="var(--accent)" strokeWidth="1.5" />
      </g>
    </svg>
  );
}

// Version 2 : un bonhomme (silhouette trait, même langage que les
// pictogrammes de l'app) qui enchaîne un muscle-up à la barre — traction,
// passage au-dessus, puis verrouillage bras tendus au-dessus de la barre.
// Trois poses fixes qui se fondent l'une dans l'autre (crossfade), plutôt
// qu'une articulation complexe.
function MuscleUpLogo({ size = 140 }) {
  const s = "var(--accent)";
  return (
    <svg width={size} height={size} viewBox="0 0 140 160" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="barGrad3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E8ECEF" />
          <stop offset="50%" stopColor="#AFB6BC" />
          <stop offset="100%" stopColor="#6B7278" />
        </linearGradient>
        <radialGradient id="flashGrad3" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.9" />
          <stop offset="60%" stopColor="var(--accent)" stopOpacity="0.25" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* barre fixe, ne bouge jamais */}
      <rect x="28" y="42" width="84" height="7" rx="3.5" fill="url(#barGrad3)" />
      <circle cx="45" cy="45.5" r="4" fill="#2A2E33" />
      <circle cx="85" cy="45.5" r="4" fill="#2A2E33" />

      {/* flash d'énergie au moment du verrouillage final */}
      <circle className="flash-burst2" cx="65" cy="30" r="55" fill="url(#flashGrad3)" />

      {/* Pose 1 — suspension bras tendus */}
      <g className="pose-hang" strokeLinecap="round">
        <circle cx="65" cy="60" r="9" fill="none" stroke={s} strokeWidth="3" />
        <line x1="45" y1="45" x2="65" y2="72" stroke={s} strokeWidth="3" />
        <line x1="85" y1="45" x2="65" y2="72" stroke={s} strokeWidth="3" />
        <line x1="65" y1="72" x2="65" y2="112" stroke={s} strokeWidth="3" />
        <line x1="65" y1="112" x2="56" y2="150" stroke={s} strokeWidth="3" />
        <line x1="65" y1="112" x2="74" y2="150" stroke={s} strokeWidth="3" />
      </g>

      {/* Pose 2 — traction, menton à la barre, jambes qui se replient */}
      <g className="pose-pull" strokeLinecap="round">
        <circle cx="68" cy="49" r="9" fill="none" stroke={s} strokeWidth="3" />
        <line x1="45" y1="45" x2="68" y2="58" stroke={s} strokeWidth="3" />
        <line x1="85" y1="45" x2="68" y2="58" stroke={s} strokeWidth="3" />
        <line x1="68" y1="58" x2="62" y2="88" stroke={s} strokeWidth="3" />
        <line x1="62" y1="88" x2="48" y2="100" stroke={s} strokeWidth="3" />
        <line x1="62" y1="88" x2="78" y2="98" stroke={s} strokeWidth="3" />
      </g>

      {/* Pose 3 — verrouillage, corps au-dessus de la barre */}
      <g className="pose-lock" strokeLinecap="round">
        <circle cx="65" cy="20" r="9" fill="none" stroke={s} strokeWidth="3" />
        <line x1="65" y1="29" x2="65" y2="42" stroke={s} strokeWidth="3" />
        <line x1="65" y1="38" x2="45" y2="45" stroke={s} strokeWidth="3" />
        <line x1="65" y1="38" x2="85" y2="45" stroke={s} strokeWidth="3" />
        <line x1="65" y1="42" x2="60" y2="78" stroke={s} strokeWidth="3" />
        <line x1="60" y1="78" x2="53" y2="112" stroke={s} strokeWidth="3" />
        <line x1="60" y1="78" x2="67" y2="112" stroke={s} strokeWidth="3" />
      </g>
    </svg>
  );
}

// Plantes grises décoratives en fond de l'écran de lancement — purement
// esthétiques, en camaïeu de gris discret pour ne pas voler la vedette.
// On en met beaucoup, réparties sur tous les bords, pour un effet "feuillage dense".
function LeafCluster({ stemD, leaves, style }) {
  const leafPath = "M0 0 C 10 -18, 26 -22, 34 -40 C 24 -34, 12 -30, 0 0 Z";
  return (
    <svg width="160" height="200" viewBox="0 0 160 200" style={{ position: "absolute", ...style }}>
      <g stroke="#3A3F45" strokeWidth="2" fill="#2A2E33">
        <path d={stemD} fill="none" />
        {leaves.map((l, i) => (
          <path key={i} d={leafPath} transform={`translate(${l[0]},${l[1]}) rotate(${l[2]}) scale(${l[3]})`} />
        ))}
      </g>
    </svg>
  );
}

function GrayPlants() {
  const clusters = [
    // bas gauche, grand bouquet
    { stemD: "M20 200 C 18 150 30 110 55 82", leaves: [[30,140,-30,1.3],[45,112,20,1.5],[55,82,-60,1.1],[38,165,100,1.2],[22,120,150,0.9]], style: { bottom: -30, left: -35, opacity: 0.55 } },
    // haut droit
    { stemD: "M140 0 C 138 45 120 80 95 100", leaves: [[130,25,150,1.2],[115,55,210,1.4],[95,100,120,1.1],[120,80,260,1],[135,10,320,0.9]], style: { top: -35, right: -30, opacity: 0.45 } },
    // bas droit
    { stemD: "M140 200 C 138 155 120 120 95 95", leaves: [[130,150,140,1.1],[112,125,200,1.3],[95,95,110,1],[122,110,250,0.9]], style: { bottom: -35, right: -30, opacity: 0.4 } },
    // haut gauche
    { stemD: "M20 0 C 22 40 38 70 60 90", leaves: [[28,25,-140,1],[45,55,-190,1.2],[60,90,-110,0.9],[35,10,-250,0.8]], style: { top: -30, left: -30, opacity: 0.35 } },
    // milieu bord gauche
    { stemD: "M10 100 C 12 130 22 150 40 165", leaves: [[16,120,-20,0.8],[28,145,30,1],[40,165,-70,0.7]], style: { top: "38%", left: -55, opacity: 0.3 } },
    // milieu bord droit
    { stemD: "M150 90 C 148 120 138 140 120 155", leaves: [[144,110,160,0.8],[132,135,210,0.95],[120,155,130,0.7]], style: { top: "42%", right: -55, opacity: 0.28 } },
    // bas centre gauche, petit
    { stemD: "M60 200 C 58 175 64 155 78 140", leaves: [[64,165,-40,0.7],[74,148,10,0.8]], style: { bottom: -60, left: "18%", opacity: 0.25 } },
    // bas centre droit, petit
    { stemD: "M100 200 C 102 175 96 155 82 140", leaves: [[96,165,40,0.7],[86,148,-10,0.8]], style: { bottom: -60, right: "16%", opacity: 0.22 } },
    // haut centre, petit, discret
    { stemD: "M75 0 C 77 20 82 34 92 44", leaves: [[80,18,-160,0.6],[88,36,-100,0.65]], style: { top: -50, left: "42%", opacity: 0.18 } },
  ];
  return (
    <>
      {clusters.map((c, i) => (
        <LeafCluster key={i} stemD={c.stemD} leaves={c.leaves} style={c.style} />
      ))}
    </>
  );
}

function SplashScreen({ leaving }) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        background: "#111417",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        opacity: leaving ? 0 : 1,
        transition: "opacity 0.4s ease",
        pointerEvents: leaving ? "none" : "auto",
        overflow: "hidden",
      }}
    >
      <FontLoader />
      <GrayPlants />
      <div style={{ "--accent": "#F37121", "--accent-dark": "#C2560F", position: "relative", width: 300, height: 140, zIndex: 1 }}>
        <div className="barbell-wrap" style={{ position: "absolute", top: 0, left: "50%", transform: "translateX(-50%)" }}>
          <BarbellLoadLogo size={140} />
        </div>
        <div className="cest-parti" style={{ position: "absolute", top: 46, left: "50%", transform: "translateX(-50%)", whiteSpace: "nowrap", textAlign: "center" }}>
          <div style={{ fontFamily: "'Caveat', cursive", fontWeight: 700, fontSize: 46, color: "#F5F6F3", lineHeight: 1 }}>
            C'est parti 🔥
          </div>
        </div>
      </div>
      <div className="splash-dots" style={{ display: "flex", gap: 6, marginTop: 34, zIndex: 1 }}>
        <span className="splash-dot" style={{ animationDelay: "0s" }} />
        <span className="splash-dot" style={{ animationDelay: "0.15s" }} />
        <span className="splash-dot" style={{ animationDelay: "0.3s" }} />
      </div>
    </div>
  );
}

function TallyMarks({ done, total }) {
  const strokes = [];
  for (let i = 0; i < total; i++) {
    strokes.push(
      <span
        key={i}
        style={{
          display: "inline-block",
          width: 4,
          height: 22,
          marginRight: 4,
          borderRadius: 2,
          background: i < done ? "var(--accent)" : "rgba(244,241,234,0.15)",
          transform: i % 5 === 4 ? "rotate(28deg) translate(-6px,-2px)" : "none",
          transformOrigin: "bottom",
          transition: "background 0.25s ease",
        }}
      />
    );
  }
  return <div style={{ display: "flex", alignItems: "flex-end" }}>{strokes}</div>;
}

// ---------- Carte de salle de Nathan (QR code d'accès) ----------
// Affichée seulement quand le programme NathanFourmi est chargé.
const GYM_CARD = { code: "F214835388", size: 21, path: "M0 0.5h7m1 0h2m1 0h2m1 0h7m-21 1h1m5 0h1m1 0h1m5 0h1m5 0h1m-21 1h1m1 0h3m1 0h1m2 0h2m1 0h1m1 0h1m1 0h3m1 0h1m-21 1h1m1 0h3m1 0h1m1 0h2m1 0h2m1 0h1m1 0h3m1 0h1m-21 1h1m1 0h3m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h3m1 0h1m-21 1h1m5 0h1m1 0h5m1 0h1m5 0h1m-21 1h7m1 0h1m1 0h1m1 0h1m1 0h7m-12 1h2m-8 1h1m2 0h1m2 0h1m2 0h1m2 0h3m1 0h2m-17 1h1m3 0h1m1 0h1m1 0h4m1 0h1m-18 1h3m1 0h4m2 0h2m1 0h2m3 0h1m1 0h1m-21 1h1m1 0h2m1 0h1m3 0h2m1 0h1m1 0h2m1 0h1m1 0h1m-20 1h1m1 0h2m2 0h4m1 0h2m3 0h1m-9 1h3m1 0h3m2 0h1m2 0h1m-21 1h7m8 0h3m-18 1h1m5 0h1m-7 1h1m1 0h3m1 0h1m3 0h1m3 0h1m2 0h2m1 0h1m-21 1h1m1 0h3m1 0h1m1 0h4m3 0h2m1 0h3m-21 1h1m1 0h3m1 0h1m3 0h1m1 0h2m2 0h1m3 0h1m-21 1h1m5 0h1m2 0h4m5 0h1m1 0h1m-21 1h7m2 0h1m1 0h8" };

function GymQr({ size = 220 }) {
  const q = 4; // marge blanche autour du code, nécessaire pour la lecture
  return (
    <svg width={size} height={size} viewBox={`${-q} ${-q} ${GYM_CARD.size + 2 * q} ${GYM_CARD.size + 2 * q}`} shapeRendering="crispEdges" role="img" aria-label={`QR code de la carte de salle ${GYM_CARD.code}`} style={{ display: "block", background: "#FFFFFF" }}>
      <rect x={-q} y={-q} width={GYM_CARD.size + 2 * q} height={GYM_CARD.size + 2 * q} fill="#FFFFFF" />
      <path d={GYM_CARD.path} stroke="#000000" strokeWidth="1" fill="none" />
    </svg>
  );
}

function GymCardTile() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    // Garde l'écran allumé pendant que la borne lit le code.
    let lock = null;
    try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then((l) => { lock = l; }).catch(() => {}); } catch (e) {}
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); try { lock && lock.release(); } catch (e) {} };
  }, [open]);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", background: "var(--surface)", border: "1px solid var(--surface-raised)", borderRadius: 14, padding: "10px 12px", marginBottom: 14, cursor: "pointer", color: "var(--text)" }}
      >
        <span style={{ borderRadius: 6, overflow: "hidden", border: "2px solid var(--accent)", flexShrink: 0 }}><GymQr size={44} /></span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontFamily: "Inter", fontWeight: 700, fontSize: 14 }}>Ma carte de salle</span>
          <span style={{ display: "block", fontFamily: "'Roboto Mono', monospace", fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{GYM_CARD.code}</span>
        </span>
        <span style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 12.5, color: "var(--accent)", flexShrink: 0 }}>Afficher</span>
      </button>
      {open && createPortal(
        <div
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Carte de salle"
          style={{ position: "fixed", inset: 0, zIndex: 80, background: "#FFFFFF", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, padding: 24, fontFamily: "Inter, sans-serif", color: "#12161A" }}
        >
          <div style={{ fontWeight: 700, fontSize: 18 }}>Carte de salle</div>
          <div style={{ padding: 10, border: "6px solid #F37121", borderRadius: 14, background: "#FFFFFF" }}>
            <GymQr size={Math.min(300, typeof window !== "undefined" ? window.innerWidth - 90 : 300)} />
          </div>
          <div style={{ fontFamily: "'Roboto Mono', monospace", fontWeight: 700, fontSize: 20, letterSpacing: 1 }}>{GYM_CARD.code}</div>
          <div style={{ fontSize: 13, color: "#5B636C", textAlign: "center", maxWidth: 280, lineHeight: 1.4 }}>Monte la luminosité et présente l'écran à la borne. Touche l'écran pour fermer.</div>
        </div>,
        document.body
      )}
    </>
  );
}

export default function SportApp() {
  const [view, setView] = useState("accueil"); // accueil | jour | creer
  const [openDay, setOpenDay] = useState(null);
  const [program, setProgram] = useState(getDefaultProgram);
  const [logs, setLogs] = useState([]);
  const [progress, setProgress] = useState({});
  const [weights, setWeights] = useState({});
  const [weightLogs, setWeightLogs] = useState({});
  const [validatedDays, setValidatedDays] = useState([]);
  const [notes, setNotes] = useState({});
  const [remindersEnabled, setRemindersEnabled] = useState(false);
  const [milestoneSeen, setMilestoneSeen] = useState(0);
  const [waterIntake, setWaterIntake] = useState({});
  const [seriesLogs, setSeriesLogs] = useState({});
  const [frozenDays, setFrozenDays] = useState([]);
  const [daySwaps, setDaySwaps] = useState({});

  const todayWaterCount = waterIntake[todayISO()] || 0;
  const setWaterFor = (count) => {
    const clamped = Math.max(0, count);
    const next = { ...waterIntake, [todayISO()]: clamped };
    setWaterIntake(next);
    persist(STORAGE_KEY_WATER, next);
  };
  const addBottle = () => setWaterFor(todayWaterCount + 1);
  const removeBottle = () => setWaterFor(todayWaterCount - 1);
  const [celebrating, setCelebrating] = useState(null);
  const [pendingDetail, setPendingDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showSplash, setShowSplash] = useState(true);
  const [splashLeaving, setSplashLeaving] = useState(false);

  // ---- Admin (Supabase) : session, membres, invitation reçue ----
  // adminSession = { access_token, refresh_token, expires_at }
  const [adminSession, setAdminSession] = useState(null);
  const adminSessionRef = useRef(null);
  adminSessionRef.current = adminSession;
  const [memberCode, setMemberCode] = useState(null);
  const [memberInfo, setMemberInfo] = useState(null);
  const [memberBanner, setMemberBanner] = useState(false);

  // Au chargement : lien d'invitation dans l'URL (?invite=CODE), sinon code
  // déjà mémorisé sur cet appareil, sinon session admin déjà ouverte.
  useEffect(() => {
    (async () => {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const urlInvite = urlParams.get("invite");
        let codeToLoad = urlInvite;
        if (!codeToLoad) {
          const saved = await storage.get(STORAGE_KEY_MEMBER_CODE);
          if (saved) codeToLoad = saved.value;
        }
        if (codeToLoad && SUPABASE_CONFIGURED) {
          setMemberCode(codeToLoad);
          await storage.set(STORAGE_KEY_MEMBER_CODE, codeToLoad);
          const rows = await supabaseRequest(`/rest/v1/members?invite_code=eq.${encodeURIComponent(codeToLoad)}&select=*`);
          if (rows && rows[0]) {
            setMemberInfo(rows[0]);
            if (urlInvite) setMemberBanner(true);
          }
        }
      } catch (e) {}
      try {
        // Ancien format = jeton seul (sans refresh_token) : inutilisable, on
        // l'ignore et le coach se reconnecte une fois.
        const saved = await storage.get(STORAGE_KEY_ADMIN_SESSION);
        if (saved && saved.value && saved.value.startsWith("{")) {
          const s = JSON.parse(saved.value);
          if (s && s.refresh_token) setAdminSession(s);
        }
      } catch (e) {}
    })();
  }, []);

  const saveAdminSession = async (session) => {
    setAdminSession(session);
    adminSessionRef.current = session;
    try {
      await storage.set(STORAGE_KEY_ADMIN_SESSION, session ? JSON.stringify(session) : "");
    } catch (e) {}
  };

  // Renvoie un jeton valide, en le renouvelant automatiquement s'il expire
  // dans moins d'une minute. Une seule demande de renouvellement à la fois.
  const refreshPromiseRef = useRef(null);
  const getAdminToken = async () => {
    const s = adminSessionRef.current;
    if (!s) throw new Error("Session expirée — reconnecte-toi.");
    if (s.expires_at - Date.now() > 60 * 1000) return s.access_token;
    if (!refreshPromiseRef.current) {
      refreshPromiseRef.current = supabaseRefresh(s.refresh_token)
        .then(async (data) => {
          const next = toAdminSession(data);
          await saveAdminSession(next);
          return next.access_token;
        })
        .catch(async (e) => {
          await saveAdminSession(null);
          setView("admin-login");
          throw e;
        })
        .finally(() => {
          refreshPromiseRef.current = null;
        });
    }
    return refreshPromiseRef.current;
  };

  const applyMemberProgram = () => {
    if (!memberInfo) return;
    let target = null;
    if (memberInfo.program_key === "nathan") target = NATHAN_PROGRAM;
    else if (memberInfo.program_key === "david") target = DAVID_PROGRAM;
    else if (memberInfo.program_key === "custom" && memberInfo.custom_program) target = memberInfo.custom_program;
    if (!target) return;
    // On garde les id d'origine des exercices (pas de uid() ici) : ce sont
    // ces id qui servent de clé pour retrouver le poids déjà enregistré la
    // dernière fois, y compris quand ce même programme est rechargé plus tard.
    const withIds = target.map((block) => ({ ...block, id: uid(), exercises: block.exercises.map((ex) => ({ ...ex })) }));
    setProgram(withIds);
    persist(STORAGE_KEY_PROGRAM, withIds);
    setMemberBanner(false);
    setView("accueil");
  };

  // Chrono de repos partagé dans toute l'app : démarré automatiquement
  // quand on valide une série, avec retour auto à la séance à la fin.
  const [restDuration, setRestDuration] = useState(90);
  const [restRemaining, setRestRemaining] = useState(90);
  const [restRunning, setRestRunning] = useState(false);
  const [restAutoReturn, setRestAutoReturn] = useState(false);
  const restIntervalRef = useRef(null);
  // Heure (ms) à laquelle le repos se termine. Le temps restant est recalculé
  // à partir de cette heure : il reste juste même si le téléphone met
  // l'appli en veille quand l'écran est éteint.
  const restEndRef = useRef(0);
  const restRemainingRef = useRef(90);
  restRemainingRef.current = restRemaining;
  const restRunningRef = useRef(false);
  restRunningRef.current = restRunning;

  // Modification manuelle du temps restant (+15s / −15s, préréglages) :
  // si le chrono tourne, on recale l'heure de fin.
  const setRestRemainingManual = (value) => {
    const v = typeof value === "function" ? value(restRemainingRef.current) : value;
    if (restRunningRef.current) restEndRef.current = Date.now() + v * 1000;
    setRestRemaining(v);
  };

  const playDing = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const ding = (delay) => {
        const startAt = ctx.currentTime + delay;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, startAt);
        gain.gain.exponentialRampToValueAtTime(0.28, startAt + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 1.1);
        gain.connect(ctx.destination);
        const fundamental = ctx.createOscillator();
        fundamental.type = "sine";
        fundamental.frequency.setValueAtTime(1046.5, startAt);
        fundamental.connect(gain);
        fundamental.start(startAt);
        fundamental.stop(startAt + 1.1);
        const fifth = ctx.createOscillator();
        fifth.type = "sine";
        fifth.frequency.setValueAtTime(1568, startAt);
        const fifthGain = ctx.createGain();
        fifthGain.gain.setValueAtTime(0.12, startAt);
        fifthGain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.7);
        fifth.connect(fifthGain).connect(ctx.destination);
        fifth.start(startAt);
        fifth.stop(startAt + 0.7);
      };
      ding(0);
      ding(0.35);
    } catch (e) {}
  };

  useEffect(() => {
    if (!restRunning) return undefined;
    restEndRef.current = Date.now() + restRemainingRef.current * 1000;
    const tick = () => {
      const left = Math.max(0, Math.ceil((restEndRef.current - Date.now()) / 1000));
      setRestRemaining(left);
      if (left <= 0) {
        clearInterval(restIntervalRef.current);
        setRestRunning(false);
        try {
          if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
        } catch (e) {}
        playDing();
        if (document.visibilityState === "hidden") {
          showAppNotification("Repos terminé", { body: "C'est reparti pour la série suivante.", tag: "repos", renotify: true });
        }
      }
    };
    restIntervalRef.current = setInterval(tick, 250);
    // Au retour sur l'appli (écran rallumé), mise à jour immédiate.
    const onVisible = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(restIntervalRef.current);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [restRunning]);

  // Quand le chrono atteint 0 et qu'il a été lancé automatiquement (après une
  // série), on revient à la séance après un court instant pour laisser le
  // temps de voir "Repos terminé".
  useEffect(() => {
    if (restRemaining === 0 && restAutoReturn) {
      const t = setTimeout(() => {
        setRestAutoReturn(false);
        setView("jour");
      }, 1400);
      return () => clearTimeout(t);
    }
  }, [restRemaining, restAutoReturn]);

  // Démarre le chrono de repos avec la durée de l'exercice (ou la dernière
  // durée utilisée à défaut), bascule sur l'écran chrono, et note qu'il faudra
  // revenir automatiquement à la séance une fois le repos terminé.
  // Exercice sur lequel revenir à la fin du repos (celui qu'on vient de
  // valider, ou le suivant s'il est terminé).
  const [returnToEx, setReturnToEx] = useState(null);

  const startRestTimer = (restLabel, targetExId = null) => {
    setReturnToEx(targetExId);
    try { window.scrollTo(0, 0); } catch (e) {}
    const seconds = parseRestSeconds(restLabel) || restDuration;
    // Si le chrono tournait déjà, l'effet ne se relance pas : on recale ici.
    restEndRef.current = Date.now() + seconds * 1000;
    restRemainingRef.current = seconds;
    setRestDuration(seconds);
    setRestRemaining(seconds);
    setRestRunning(true);
    setRestAutoReturn(true);
    setView("chrono");
  };

  // ---- Rappel eau : se répète automatiquement toutes les 20 minutes,
  // indépendamment du chrono de repos, jusqu'à ce qu'on le désactive. ----
  const WATER_INTERVAL = 20 * 60;
  const [waterEnabled, setWaterEnabled] = useState(false);
  const [waterRemaining, setWaterRemaining] = useState(WATER_INTERVAL);
  const [waterAlert, setWaterAlert] = useState(false);
  const waterIntervalRef = useRef(null);
  const waterEndRef = useRef(0);

  useEffect(() => {
    if (!waterEnabled) return undefined;
    waterEndRef.current = Date.now() + WATER_INTERVAL * 1000;
    const tick = () => {
      const now = Date.now();
      if (now >= waterEndRef.current) {
        // Rappel dû : on prévient une seule fois, puis on cale le suivant
        // (en sautant ceux manqués pendant que l'écran était éteint).
        while (waterEndRef.current <= now) waterEndRef.current += WATER_INTERVAL * 1000;
        try {
          if (navigator.vibrate) navigator.vibrate([150, 80, 150, 80, 150]);
        } catch (e) {}
        playDing();
        setWaterAlert(true);
        setTimeout(() => setWaterAlert(false), 5000);
        showAppNotification("💧 C'est l'heure de boire !", { body: "Tu peux aller remplir ta gourde au distributeur.", tag: "eau", renotify: true });
      }
      setWaterRemaining(Math.max(0, Math.ceil((waterEndRef.current - now) / 1000)));
    };
    waterIntervalRef.current = setInterval(tick, 1000);
    const onVisible = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(waterIntervalRef.current);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [waterEnabled]);

  const toggleWaterReminder = async () => {
    const next = !waterEnabled;
    if (next && "Notification" in window && Notification.permission === "default") {
      try {
        await Notification.requestPermission();
      } catch (e) {}
    }
    setWaterEnabled(next);
    if (next) setWaterRemaining(WATER_INTERVAL);
  };

  useEffect(() => {
    const t1 = setTimeout(() => setSplashLeaving(true), 2900);
    const t2 = setTimeout(() => setShowSplash(false), 3300);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const p = await storage.get(STORAGE_KEY_LOGS);
        if (p) setLogs(JSON.parse(p.value));
      } catch (e) {}
      try {
        const pr = await storage.get(STORAGE_KEY_PROGRESS);
        if (pr) setProgress(JSON.parse(pr.value));
      } catch (e) {}
      try {
        const prog = await storage.get(STORAGE_KEY_PROGRAM);
        const saved = prog ? JSON.parse(prog.value) : null;
        // Mise à jour des programmes intégrés (une seule fois par révision) :
        // le programme enregistré sur le téléphone est remplacé par le cycle 2
        // — celui de David s'il utilisait DavidFourmi, sinon celui du PDF.
        const cycleFlag = await storage.get(STORAGE_KEY_PROGRAM_CYCLE);
        const isDavid = Array.isArray(saved) && saved.some((b) => b.david);
        if (!cycleFlag || Number(cycleFlag.value) < PROGRAM_REVISION) {
          const source = isDavid ? DAVID_PROGRAM : getDefaultProgram();
          const fresh = source.map((b) => ({ ...b, exercises: b.exercises.map((ex) => ({ ...ex })) }));
          setProgram(fresh);
          await storage.set(STORAGE_KEY_PROGRAM, JSON.stringify(fresh));
        } else if (saved) {
          setProgram(saved);
        }
        await storage.set(STORAGE_KEY_PROGRAM_CYCLE, String(PROGRAM_REVISION));
      } catch (e) {}
      try {
        const w = await storage.get(STORAGE_KEY_WEIGHTS);
        if (w) setWeights(JSON.parse(w.value));
      } catch (e) {}
      try {
        const wl = await storage.get(STORAGE_KEY_WEIGHTLOGS);
        if (wl) setWeightLogs(JSON.parse(wl.value));
      } catch (e) {}
      try {
        const v = await storage.get(STORAGE_KEY_VALIDATED);
        if (v) setValidatedDays(JSON.parse(v.value));
      } catch (e) {}
      try {
        const n = await storage.get(STORAGE_KEY_NOTES);
        if (n) setNotes(JSON.parse(n.value));
      } catch (e) {}
      try {
        const rem = await storage.get(STORAGE_KEY_REMINDERS);
        if (rem) setRemindersEnabled(JSON.parse(rem.value).enabled);
      } catch (e) {}
      try {
        const ms = await storage.get(STORAGE_KEY_MILESTONE);
        if (ms) setMilestoneSeen(JSON.parse(ms.value));
      } catch (e) {}
      try {
        const w = await storage.get(STORAGE_KEY_WATER);
        if (w) setWaterIntake(JSON.parse(w.value));
      } catch (e) {}
      try {
        const s = await storage.get(STORAGE_KEY_SERIES);
        if (s) setSeriesLogs(JSON.parse(s.value));
      } catch (e) {}
      try {
        const f = await storage.get(STORAGE_KEY_FROZEN);
        if (f) setFrozenDays(JSON.parse(f.value));
      } catch (e) {}
      try {
        const ds = await storage.get(STORAGE_KEY_DAY_SWAPS);
        if (ds) {
          // On garde les changements d'aujourd'hui et des jours à venir ;
          // ceux des jours passés sont oubliés (tout redevient normal).
          const all = JSON.parse(ds.value) || {};
          const kept = {};
          Object.keys(all).forEach((d) => { if (d >= todayISO()) kept[d] = all[d]; });
          setDaySwaps(kept);
          if (Object.keys(kept).length !== Object.keys(all).length) await storage.set(STORAGE_KEY_DAY_SWAPS, JSON.stringify(kept));
        }
      } catch (e) {}
      setLoading(false);
    })();
  }, []);

  const persist = useCallback(async (key, value) => {
    try {
      await storage.set(key, JSON.stringify(value));
    } catch (e) {
      console.error("Erreur de sauvegarde", e);
    }
  }, []);

  const bumpSet = (ex, weekday) => {
    const exId = ex.id;
    const key = `${todayISO()}:${exId}`;
    const current = progress[key] || 0;
    if (current >= ex.sets) return;
    const next = { ...progress, [key]: current + 1 };
    setProgress(next);
    persist(STORAGE_KEY_PROGRESS, next);
    if (current + 1 === ex.sets) {
      const entry = { id: uid(), date: todayISO(), exerciseId: exId, exerciseName: ex.name, weekday };
      const nextLogs = [entry, ...logs];
      setLogs(nextLogs);
      persist(STORAGE_KEY_LOGS, nextLogs);
    }
    // Enregistre un point de progression (poids + volume) pour cet exercice
    const w = Number(weights[exId]);
    if (w > 0) {
      const history = weightLogs[exId] || [];
      const volume = null; // le volume se calcule à partir des séries cochées
      const withoutToday = history.filter((h) => h.date !== todayISO());
      const nextHistory = [...withoutToday, { date: todayISO(), weight: w, volume }].sort((a, b) => (a.date < b.date ? -1 : 1));
      const nextWeightLogs = { ...weightLogs, [exId]: nextHistory };
      setWeightLogs(nextWeightLogs);
      persist(STORAGE_KEY_WEIGHTLOGS, nextWeightLogs);
      syncMemberProgress({ weightLogs: nextWeightLogs });
    }
    // Lance automatiquement le chrono de repos, sauf pour les exercices sans
    // repos défini (cardio/mobilité en minutes, ex.rest === "—").
    if (ex.rest !== "—") {
      startRestTimer(ex.rest, ex.id);
    }
  };

  const setWeight = (exId, value) => {
    const next = { ...weights, [exId]: value };
    setWeights(next);
    persist(STORAGE_KEY_WEIGHTS, next);
  };

  const logEvolution = (exId, weightValue, exercise) => {
    const w = Number(weightValue);
    if (!(w > 0)) return;
    setWeight(exId, String(w));
    const history = weightLogs[exId] || [];
    // Pas de volume ici : enregistrer un poids ne veut pas dire avoir fait
    // les séries (c'était la cause des "3 tonnes" dans Évolution).
    const volume = null;
    const withoutToday = history.filter((h) => h.date !== todayISO());
    const nextHistory = [...withoutToday, { date: todayISO(), weight: w, volume }].sort((a, b) => (a.date < b.date ? -1 : 1));
    const nextWeightLogs = { ...weightLogs, [exId]: nextHistory };
    setWeightLogs(nextWeightLogs);
    persist(STORAGE_KEY_WEIGHTLOGS, nextWeightLogs);
    syncMemberProgress({ weightLogs: nextWeightLogs });
  };

  // ---- Tableau des séries : reps + kg saisis série par série ----
  // Modifie une ligne (série) d'un exercice pour aujourd'hui. Quand une série
  // est cochée / décochée, on met à jour le compteur de séries, l'historique
  // des charges (charge max + volume réel), et on lance le minuteur de repos.
  const updateSeriesRow = (ex, weekday, index, patch, block) => {
    const date = todayISO();
    const dayLogs = seriesLogs[date] || {};
    const rows = Array.from({ length: Math.max(ex.sets, (dayLogs[ex.id] || []).length) }, (_, i) => ({ ...((dayLogs[ex.id] || [])[i] || {}) }));
    const wasDone = !!rows[index].done;
    rows[index] = { ...rows[index], ...patch };
    const nextSeries = { ...seriesLogs, [date]: { ...dayLogs, [ex.id]: rows } };
    setSeriesLogs(nextSeries);
    persist(STORAGE_KEY_SERIES, nextSeries);

    const doneChanged = "done" in patch && !!patch.done !== wasDone;
    // Reps ou kg corrigés sur une série déjà cochée : on met juste à jour
    // l'historique des charges (sans relancer le minuteur).
    if (!doneChanged) {
      if (rows[index].done && ("reps" in patch || "kg" in patch)) updateWeightHistory(ex, rows, date);
      return;
    }

    // Compteur de séries faites (sert à la barre de progression et au streak).
    const doneCount = rows.slice(0, ex.sets).filter((r) => r.done).length;
    const key = `${date}:${ex.id}`;
    const nextProgress = { ...progress };
    if (doneCount > 0) nextProgress[key] = doneCount;
    else delete nextProgress[key];
    setProgress(nextProgress);
    persist(STORAGE_KEY_PROGRESS, nextProgress);

    // Journal "exercice terminé" quand toutes les séries sont cochées.
    const withoutEntry = logs.filter((l) => !(l.date === date && l.exerciseId === ex.id));
    const nextLogs = doneCount >= ex.sets
      ? [{ id: uid(), date, exerciseId: ex.id, exerciseName: ex.name, weekday }, ...withoutEntry]
      : withoutEntry;
    if (nextLogs.length !== logs.length) {
      setLogs(nextLogs);
      persist(STORAGE_KEY_LOGS, nextLogs);
    }

    updateWeightHistory(ex, rows, date);

    // Minuteur de repos après une série cochée — sauf exercices sans repos
    // (cardio, mobilité) et sauf si toute la séance est terminée.
    // Superset : pas de repos entre les exercices enchaînés, 2 min après le
    // dernier exercice du superset.
    const idxInBlock = block ? block.exercises.findIndex((e) => e.id === ex.id) : -1;
    const links = idxInBlock >= 0 ? supersetLinks(block.exercises, idxInBlock) : { withNext: false, withPrev: false };
    const restLabel = links.withNext ? null : links.withPrev ? SUPERSET_REST : ex.rest;
    if (patch.done && restLabel && restLabel !== "—") {
      const sessionDone = block
        ? block.exercises.every((e) => (e.id === ex.id ? doneCount : nextProgress[`${date}:${e.id}`] || 0) >= e.sets)
        : false;
      if (!sessionDone) {
        // Exercice terminé → on reviendra sur le suivant ; sinon sur celui-ci.
        const nextEx = block && idxInBlock >= 0 ? block.exercises[idxInBlock + 1] : null;
        const target = doneCount >= ex.sets && nextEx ? nextEx.id : ex.id;
        startRestTimer(restLabel, target);
      }
    }
  };

  // Historique des charges : charge la plus lourde du jour + volume réel,
  // calculés sur les séries cochées.
  const updateWeightHistory = (ex, rows, date) => {
    const doneWithKg = rows.filter((r) => r.done && toNumber(r.kg) > 0);
    const history = (weightLogs[ex.id] || []).filter((h) => h.date !== date);
    let nextHistory = history;
    if (doneWithKg.length) {
      const maxKg = Math.max(...doneWithKg.map((r) => toNumber(r.kg)));
      const volume = doneWithKg.reduce((s, r) => s + (toNumber(r.reps) || 0) * toNumber(r.kg), 0) || null;
      nextHistory = [...history, { date, weight: maxKg, volume }].sort((a, b) => (a.date < b.date ? -1 : 1));
      const nextWeights = { ...weights, [ex.id]: String(maxKg) };
      setWeights(nextWeights);
      persist(STORAGE_KEY_WEIGHTS, nextWeights);
    }
    const nextWeightLogs = { ...weightLogs, [ex.id]: nextHistory };
    if (!nextHistory.length) delete nextWeightLogs[ex.id];
    setWeightLogs(nextWeightLogs);
    persist(STORAGE_KEY_WEIGHTLOGS, nextWeightLogs);
    syncMemberProgress({ weightLogs: nextWeightLogs });
  };

  const resetSet = (exId) => {
    const key = `${todayISO()}:${exId}`;
    const todaySeries = seriesLogs[todayISO()] || {};
    if (todaySeries[exId]) {
      const nextDay = { ...todaySeries };
      delete nextDay[exId];
      const nextSeries = { ...seriesLogs, [todayISO()]: nextDay };
      setSeriesLogs(nextSeries);
      persist(STORAGE_KEY_SERIES, nextSeries);
    }
    if (!(key in progress)) return;
    const next = { ...progress };
    delete next[key];
    setProgress(next);
    persist(STORAGE_KEY_PROGRESS, next);
    const nextLogs = logs.filter((l) => !(l.date === todayISO() && l.exerciseId === exId));
    setLogs(nextLogs);
    persist(STORAGE_KEY_LOGS, nextLogs);
  };

  const saveSession = (weekday, group, exercises) => {
    const withoutThatDay = program.filter((b) => b.weekday !== weekday);
    const newBlock = { id: uid(), weekday, group, exercises: exercises.map((ex) => ({ id: uid(), ...ex })), custom: true };
    const next = [...withoutThatDay, newBlock];
    setProgram(next);
    persist(STORAGE_KEY_PROGRAM, next);
    setOpenDay(weekday);
    setView("jour");
  };

  // ---- Changer la séance / un exercice, pour un seul jour ----
  // Le changement vaut pour la prochaine date de ce jour : aujourd'hui si
  // c'est aujourd'hui, sinon le prochain samedi, lundi, etc.
  const dateForWeekday = (weekday) => {
    const d = new Date();
    const idx = WEEKDAYS.indexOf(weekday);
    const cur = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() + ((idx - cur + 7) % 7));
    return localISO(d);
  };
  const saveSwaps = (weekday, daySwap) => {
    const date = dateForWeekday(weekday);
    const next = { ...daySwaps };
    if (daySwap && (daySwap.session || Object.keys(daySwap.ex || {}).length)) next[date] = daySwap;
    else delete next[date];
    setDaySwaps(next);
    persist(STORAGE_KEY_DAY_SWAPS, next);
  };
  const swapSession = (weekday, sessionId) => {
    // Nouvelle séance : les changements d'exercices de l'ancienne sont effacés.
    const planned = program.find((b) => b.weekday === weekday);
    saveSwaps(weekday, { session: planned && planned.id === sessionId ? null : sessionId, ex: {} });
  };
  const revertSession = (weekday) => saveSwaps(weekday, null);
  const swapExercise = (weekday, exId, name) => {
    const cur = daySwaps[dateForWeekday(weekday)] || { session: null, ex: {} };
    saveSwaps(weekday, { ...cur, ex: { ...(cur.ex || {}), [exId]: name } });
  };
  const revertExercise = (weekday, exId) => {
    const cur = daySwaps[dateForWeekday(weekday)] || { session: null, ex: {} };
    const ex = { ...(cur.ex || {}) };
    delete ex[exId];
    saveSwaps(weekday, { ...cur, ex });
  };

  // Retrouve l'id d'un exercice du programme portant ce nom (pour garder son
  // historique) ; sinon un id stable tiré de la bibliothèque.
  const idForName = (name) => {
    const key = name.toLowerCase().replace(/\s*\(.*\)/, "").trim();
    for (const b of program) {
      const found = b.exercises.find((e) => e.name.toLowerCase().replace(/\s*\(.*\)/, "").trim() === key);
      if (found) return found.id;
    }
    return libId(name);
  };
  const exerciseFromName = (name, base) => {
    const id = idForName(name);
    for (const b of program) {
      const found = b.exercises.find((e) => e.id === id);
      if (found) return { ...found, superset: undefined };
    }
    return { id, name, ...defaultsFor(name), ...(base ? {} : {}) };
  };

  // Séance réellement affichée pour un jour : celle du programme, ou la séance
  // de remplacement choisie aujourd'hui, avec les exercices changés.
  const effectiveBlock = (weekday) => {
    const planned = program.find((b) => b.weekday === weekday);
    const date = dateForWeekday(weekday);
    const sw = daySwaps[date];
    const isToday = weekday === todayWeekdayFR();
    const when = isToday ? "aujourd'hui" : `${weekday.toLowerCase()} ${new Date(date + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" }).replace(".", "")}`;
    const base = { sessionId: planned ? planned.id : null, fromGroup: null, plannedGroup: planned ? planned.group : "Repos", when };
    if (!sw) return { block: planned || null, swap: base };
    let block = planned || null;
    let fromGroup = null;
    if (sw.session) {
      const extra = EXTRA_SESSIONS.find((x) => x.id === sw.session);
      const other = program.find((b) => b.id === sw.session);
      const shell = planned || { id: `repos-${weekday}`, weekday };
      if (extra) {
        block = { ...shell, group: extra.group, exercises: extra.names.map((n) => exerciseFromName(n)) };
        fromGroup = planned ? planned.group : "Repos";
      } else if (other) {
        block = { ...shell, group: other.group, exercises: other.exercises.map((e) => ({ ...e })) };
        fromGroup = planned ? planned.group : "Repos";
      }
    }
    const exSw = sw.ex || {};
    if (block && Object.keys(exSw).length) {
      block = {
        ...block,
        exercises: block.exercises.map((e) => (exSw[e.id] ? { ...exerciseFromName(exSw[e.id]), replaced: e } : e)),
      };
    }
    return { block, swap: { ...base, sessionId: sw.session || base.sessionId, fromGroup } };
  };

  // Active / désactive un superset : relie l'exercice au suivant de la séance.
  // Enregistré dans le programme, donc conservé les semaines suivantes.
  const toggleSuperset = (weekday, exId) => {
    const next = program.map((block) => {
      if (block.weekday !== weekday) return block;
      const exs = block.exercises.map((e) => ({ ...e }));
      const idx = exs.findIndex((e) => e.id === exId);
      if (idx < 0) return block;
      const ex = exs[idx];
      if (ex.superset) {
        delete ex.superset;
      } else {
        const after = exs[idx + 1];
        if (!after) return block;
        const tag = after.superset || `ss-${ex.id}`;
        ex.superset = tag;
        after.superset = tag;
      }
      // Nettoyage : un exercice seul dans son superset n'en fait plus partie.
      exs.forEach((e, i) => {
        if (e.superset && !(exs[i - 1] && exs[i - 1].superset === e.superset) && !(exs[i + 1] && exs[i + 1].superset === e.superset)) {
          delete e.superset;
        }
      });
      return { ...block, exercises: exs };
    });
    setProgram(next);
    persist(STORAGE_KEY_PROGRAM, next);
  };

  const clearDay = (weekday) => {
    const next = program.filter((b) => b.weekday !== weekday);
    setProgram(next);
    persist(STORAGE_KEY_PROGRAM, next);
  };

  // On garde les id d'origine des exercices (pas de nouveau uid() par
  // exercice) : ce sont ces id qui servent de clé pour retrouver le poids
  // déjà enregistré, y compris quand ce même programme est rechargé plus tard.
  const loadNathanProgram = () => {
    const withGeneratedIds = NATHAN_PROGRAM.map((block) => ({
      ...block,
      id: uid(),
      exercises: block.exercises.map((ex) => ({ ...ex })),
    }));
    setProgram(withGeneratedIds);
    persist(STORAGE_KEY_PROGRAM, withGeneratedIds);
    setView("accueil");
  };

  const loadDavidProgram = () => {
    const withGeneratedIds = DAVID_PROGRAM.map((block) => ({
      ...block,
      id: uid(),
      exercises: block.exercises.map((ex) => ({ ...ex })),
    }));
    setProgram(withGeneratedIds);
    persist(STORAGE_KEY_PROGRAM, withGeneratedIds);
    setView("accueil");
  };

  const validateSession = () => {
    if (validatedDays.includes(todayISO())) return;
    const next = [...validatedDays, todayISO()];
    setValidatedDays(next);
    persist(STORAGE_KEY_VALIDATED, next);
    syncMemberProgress({ validatedDays: next });

    // Vérifie si valider aujourd'hui fait franchir un palier de série.
    const newStreak = computeStreakFrom(next);
    const milestone = [...STREAK_MILESTONES].reverse().find((m) => newStreak >= m);
    if (milestone && milestone > milestoneSeen) {
      setMilestoneSeen(milestone);
      persist(STORAGE_KEY_MILESTONE, milestone);
      setCelebrating(milestone);
      setTimeout(() => setCelebrating(null), 3200);
    }
  };

  // Jours où au moins une série a été cochée : ils comptent pour la flamme
  // même si on a oublié d'appuyer sur "Valider la séance".
  const autoDaysFrom = (progressMap) => {
    const set = new Set();
    Object.entries(progressMap || {}).forEach(([key, n]) => {
      if (n > 0) set.add(key.slice(0, 10));
    });
    return Array.from(set);
  };

  // Ensemble des jours qui comptent : validés + séries cochées + gelés.
  const countedSet = (validatedList, frozenList = frozenDays, progressMap = progress) =>
    new Set([...validatedList, ...autoDaysFrom(progressMap), ...frozenList]);

  const isTrainingDay = (date) => {
    const weekday = WEEKDAYS[(date.getDay() + 6) % 7];
    return !!program.find((b) => b.weekday === weekday);
  };

  const computeStreakFrom = (validatedList, frozenList = frozenDays, progressMap = progress) => {
    const counted = countedSet(validatedList, frozenList, progressMap);
    // Programme vide : aucun jour de séance, donc pas de série. Sans ce test,
    // la boucle ne s'arrêtait jamais et l'appli se figeait.
    if (!program || !program.some((b) => WEEKDAYS.includes(b.weekday))) return 0;
    let count = 0;
    let cursor = new Date();
    // Sécurité : on ne remonte jamais plus de 3 ans en arrière.
    for (let guard = 0; guard < 1100; guard++) {
      const iso = localISO(cursor);
      const idx = (cursor.getDay() + 6) % 7;
      const weekday = WEEKDAYS[idx];
      const hasSession = !!program.find((b) => b.weekday === weekday);
      if (hasSession) {
        if (counted.has(iso)) {
          count++;
        } else if (iso === todayISO()) {
          // rien
        } else {
          break;
        }
      }
      cursor.setDate(cursor.getDate() - 1);
      if (count > 365) break;
    }
    return count;
  };

  // ---- Gel de la flamme ----
  const freezesLeftFor = (iso, list = frozenDays) =>
    FREEZES_PER_MONTH - list.filter((d) => d.slice(0, 7) === iso.slice(0, 7)).length;

  // Geler / dégeler un jour de séance passé non validé.
  const toggleFreeze = (iso) => {
    if (iso >= todayISO()) return;
    let next;
    if (frozenDays.includes(iso)) {
      next = frozenDays.filter((d) => d !== iso);
    } else {
      if (freezesLeftFor(iso) <= 0) return;
      next = [...frozenDays, iso].sort();
    }
    setFrozenDays(next);
    persist(STORAGE_KEY_FROZEN, next);
    syncMemberProgress({ frozenDays: next });
  };

  // Premier jour de séance manqué qui casse la flamme, en remontant depuis
  // hier (sur 3 semaines max). On ne le propose que s'il y avait une séance
  // comptée juste avant ce trou — sinon il n'y a pas de flamme à sauver.
  const findMissedDay = () => {
    if (!program.some((b) => WEEKDAYS.includes(b.weekday))) return null;
    const counted = countedSet(validatedDays);
    const cursor = new Date();
    for (let i = 0; i < 21; i++) {
      cursor.setDate(cursor.getDate() - 1);
      if (!isTrainingDay(cursor)) continue;
      const iso = localISO(cursor);
      if (counted.has(iso)) continue; // la chaîne tient, on continue à remonter
      const before = new Date(cursor);
      for (let j = 0; j < 14; j++) {
        before.setDate(before.getDate() - 1);
        if (isTrainingDay(before)) return counted.has(localISO(before)) ? iso : null;
      }
      return null;
    }
    return null;
  };

  const setNoteForToday = (text) => {
    const next = { ...notes, [todayISO()]: text };
    setNotes(next);
    persist(STORAGE_KEY_NOTES, next);
  };

  const toggleReminders = async () => {
    const next = !remindersEnabled;
    if (next && "Notification" in window) {
      try {
        const perm = await Notification.requestPermission();
        if (perm === "granted") {
          showAppNotification("Rappels activés 💪", { body: "On te préviendra les jours de séance." });
        }
      } catch (e) {}
    }
    setRemindersEnabled(next);
    persist(STORAGE_KEY_REMINDERS, { enabled: next });
  };

  // Rappel "best effort" à l'ouverture de l'appli : si les rappels sont
  // activés et que la séance du jour n'est pas encore validée, on tente une
  // notification. Comme tout artefact web, ça ne peut pas se déclencher en
  // arrière-plan quand l'appli est fermée — seulement quand elle est ouverte.
  useEffect(() => {
    if (!remindersEnabled || loading) return;
    const todayBlock = program.find((b) => b.weekday === todayWeekdayFR());
    if (todayBlock && !validatedDays.includes(todayISO())) {
      showAppNotification("Séance du jour 🏋️", { body: `${todayBlock.group} t'attend — n'oublie pas de valider !`, tag: "seance" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  // Consecutive-day streak, counted back from today. A rest day (no session
  // programmed) doesn't break the chain; a training day only keeps it alive
  // if it was explicitly validated.
  const computeStreak = () => computeStreakFrom(validatedDays);

  // Fait remonter un résumé de progression vers Supabase, pour que le coach
  // le voie depuis l'espace admin — uniquement si cet appareil appartient à
  // un membre invité (memberCode) et que Supabase est configuré.
  const syncMemberProgress = async (overrides = {}) => {
    if (!memberCode || !SUPABASE_CONFIGURED) return;
    try {
      const validatedList = overrides.validatedDays || validatedDays;
      const weightLogsNow = overrides.weightLogs || weightLogs;
      const streakNow = computeStreakFrom(validatedList, overrides.frozenDays || frozenDays);
      const lastValidated = validatedList.slice().sort().pop() || null;
      const todayBlock = program.find((b) => b.weekday === todayWeekdayFR());
      const summary = [];
      program.forEach((block) => {
        block.exercises.forEach((ex) => {
          const history = weightLogsNow[ex.id];
          if (history && history.length) {
            const last = history[history.length - 1];
            summary.push({ name: ex.name, weight: last.weight, date: last.date });
          }
        });
      });
      summary.sort((a, b) => (a.date < b.date ? 1 : -1));
      await supabaseRequest(`/rest/v1/members?invite_code=eq.${encodeURIComponent(memberCode)}`, {
        method: "PATCH",
        body: {
          streak: streakNow,
          last_validated_date: lastValidated,
          last_session_group: todayBlock ? todayBlock.group : null,
          progress_summary: summary.slice(0, 12),
          progress_updated_at: new Date().toISOString(),
        },
      });
    } catch (e) {}
  };

  if (loading) {
    return (
      <div style={rootStyle}>
        <FontLoader />
        <DecorBackground />
        {showSplash && <SplashScreen leaving={splashLeaving} />}
        <div style={{ maxWidth: 640, margin: "0 auto", padding: "28px 18px", position: "relative", zIndex: 1 }}>
          <div className="skeleton" style={{ width: 160, height: 26, borderRadius: 8, marginBottom: 24 }} />
          <div className="skeleton" style={{ width: "100%", height: 70, borderRadius: 16, marginBottom: 10 }} />
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="skeleton" style={{ width: "100%", height: 60, borderRadius: 12, marginBottom: 8 }} />
          ))}
        </div>
      </div>
    );
  }

  const sessionForDay = (day) => program.find((b) => b.weekday === day);
  const today = todayWeekdayFR();
  const streak = computeStreak();
  const validatedToday = validatedDays.includes(todayISO());
  const tabViews = ["accueil", "evolution", "corps", "muscles", "chrono"];
  const greeting = () => {
    const h = new Date().getHours();
    if (h < 5) return "Encore debout ?";
    if (h < 12) return "Bonjour";
    if (h < 18) return "Bon après-midi";
    return "Bonsoir";
  };
  const titles = {
    accueil: greeting(),
    evolution: "Ta progression",
    corps: "Ton corps et tes repas",
    muscles: "Ce que tu travailles",
    chrono: "Minuteur de repos",
    nathan: "",
    david: "",
    jour: "",
    creer: "",
    "admin-login": "Espace coach",
    admin: "Gestion des membres",
  };

  return (
    <div style={rootStyle}>
      <FontLoader />
      <DecorBackground />
      {showSplash && <SplashScreen leaving={splashLeaving} />}
      <div key={view} className="view-transition" style={{ maxWidth: 640, margin: "0 auto", padding: "28px 18px 100px", position: "relative", zIndex: 1 }}>
        <div style={{ marginBottom: 20, display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <AppLogoDumbbell size={38} />
            <div>
              <div style={{ fontFamily: "'Archivo Black', sans-serif", fontSize: 24, letterSpacing: "-0.5px", color: "var(--text)", lineHeight: 1.05 }}>
                MA SEMAINE
              </div>
              <div style={{ color: "var(--text-muted)", fontFamily: "Inter", fontSize: 12.5, marginTop: 3 }}>
                {titles[view]}
              </div>
            </div>
          </div>
          {!tabViews.includes(view) && (
            <button onClick={() => setView(tabViews.includes(view) ? view : "accueil")} style={backBtnStyle}>
              ← Retour
            </button>
          )}
        </div>

        {view === "accueil" && program.some((b) => b.nathan) && <GymCardTile />}

        {view === "accueil" && (
          <AccueilView
            program={program.map((b) => {
              // Affiche la séance changée (Full bras…) à la place de celle prévue.
              const e = effectiveBlock(b.weekday).block;
              return e && e !== b ? { ...b, group: e.group, exercises: e.exercises } : b;
            })}
            today={today}
            streak={streak}
            validatedDays={validatedDays}
            countedDays={Array.from(countedSet(validatedDays))}
            frozenDays={frozenDays}
            missedDay={findMissedDay()}
            freezesLeftFor={freezesLeftFor}
            onToggleFreeze={toggleFreeze}
            remindersEnabled={remindersEnabled}
            toggleReminders={toggleReminders}
            onOpenDay={(day) => {
              setOpenDay(day);
              setView("jour");
            }}
            onOpenNathan={() => setView("nathan")}
            onOpenDavid={() => setView("david")}
            onOpenAdmin={() => setView(adminSession ? "admin" : "admin-login")}
            memberInfo={memberInfo}
            memberBanner={memberBanner}
            onApplyMemberProgram={applyMemberProgram}
            onDismissMemberBanner={() => setMemberBanner(false)}
          />
        )}

        {view === "evolution" && (
          <EvolutionScreen
            program={program}
            weightLogs={weightLogs}
            seriesLogs={seriesLogs}
            renderThumb={(it) => <MachineThumb group={it.block.group} name={it.ex.name} size={42} />}
            renderShare={({ prCount, upCount }) => <ShareRecapButton streak={streak} prCount={prCount} upCount={upCount} />}
          />
        )}

        {view === "corps" && <CorpsView trainingDays={program.filter((b) => b.exercises && b.exercises.length).length || 4} />}

        {view === "muscles" && (
          <MusclesView program={program} validatedDays={validatedDays} today={today} />
        )}

        {view === "chrono" && (
          <ChronoView
            duration={restDuration}
            remaining={restRemaining}
            running={restRunning}
            autoReturn={restAutoReturn}
            setDuration={setRestDuration}
            setRemaining={setRestRemainingManual}
            setRunning={setRestRunning}
            setAutoReturn={setRestAutoReturn}
            waterEnabled={waterEnabled}
            waterRemaining={waterRemaining}
            onToggleWater={toggleWaterReminder}
            bottleCount={todayWaterCount}
            onSetBottles={setWaterFor}
            onAddBottle={addBottle}
            onRemoveBottle={removeBottle}
            onBackToSession={() => {
              setRestRunning(false);
              setRestAutoReturn(false);
              setView("jour");
            }}
          />
        )}

        {view === "nathan" && <NathanView onLoad={loadNathanProgram} isLoaded={program.some((b) => b.nathan)} />}

        {view === "david" && <DavidView onLoad={loadDavidProgram} isLoaded={program.some((b) => b.david)} />}

        {view === "admin-login" && (
          <AdminLoginView
            onLoggedIn={async (data) => {
              await saveAdminSession(toAdminSession(data));
              setView("admin");
            }}
          />
        )}

        {view === "admin" && adminSession && (
          <AdminPanelView
            getToken={getAdminToken}
            onLogout={async () => {
              await saveAdminSession(null);
              setView("accueil");
            }}
          />
        )}

        {view === "jour" && (
          <JourView
            weekday={openDay}
            isToday={openDay === today}
            block={effectiveBlock(openDay).block}
            swap={effectiveBlock(openDay).swap}
            program={program}
            onSwapSession={(id) => swapSession(openDay, id)}
            onRevertSession={() => revertSession(openDay)}
            onSwapExercise={(exId, name) => swapExercise(openDay, exId, name)}
            onRevertExercise={(exId) => revertExercise(openDay, exId)}
            progress={progress}
            bumpSet={bumpSet}
            resetSet={resetSet}
            clearDay={clearDay}
            onCreer={() => setView("creer")}
            weights={weights}
            setWeight={setWeight}
            weightLogs={weightLogs}
            logEvolution={logEvolution}
            validateSession={validateSession}
            validatedToday={validatedToday}
            initialDetail={pendingDetail}
            onDetailOpened={() => setPendingDetail(null)}
            scrollToEx={returnToEx}
            onScrolledToEx={() => setReturnToEx(null)}
            noteValue={notes[todayISO()] || ""}
            setNoteForToday={setNoteForToday}
            seriesLogs={seriesLogs}
            updateSeriesRow={updateSeriesRow}
            toggleSuperset={effectiveBlock(openDay).swap && effectiveBlock(openDay).swap.fromGroup ? null : toggleSuperset}
          />
        )}

        {view === "creer" && <CreerView saveSession={saveSession} defaultDay={openDay} />}
      </div>

      <BottomNav active={tabViews.includes(view) ? view : null} onChange={(v) => { setPendingDetail(null); setView(v); }} />
      {celebrating && <MilestoneCelebration milestone={celebrating} onClose={() => setCelebrating(null)} />}
      {waterAlert && (
        <div
          className="modal-pop"
          style={{
            position: "fixed",
            bottom: 90,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 60,
            background: "linear-gradient(120deg, var(--accent), var(--accent-dark))",
            color: "#12161A",
            borderRadius: 14,
            padding: "12px 20px",
            fontFamily: "Inter",
            fontWeight: 700,
            fontSize: 13.5,
            boxShadow: "0 8px 24px rgba(243,113,33,0.35)",
            whiteSpace: "nowrap",
          }}
        >
          💧 Tu peux aller boire de l'eau !
        </div>
      )}
    </div>
  );
}

function MilestoneCelebration({ milestone, onClose }) {
  const confettiPieces = Array.from({ length: 24 });
  return (
    <div
      onClick={onClose}
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, overflow: "hidden" }}
    >
      {confettiPieces.map((_, i) => (
        <span
          key={i}
          style={{
            position: "absolute",
            top: "-5%",
            left: `${(i * 97) % 100}%`,
            fontSize: 18 + (i % 4) * 6,
            animation: `confettiFall ${1.6 + (i % 5) * 0.3}s ease-in ${(i % 6) * 0.08}s forwards`,
          }}
        >
          {["🎉", "🔥", "⭐", "🏆"][i % 4]}
        </span>
      ))}
      <div className="modal-pop" style={{ background: "var(--surface)", borderRadius: 20, padding: "34px 30px", textAlign: "center", maxWidth: 300 }}>
        <div style={{ fontSize: 46 }}>🔥</div>
        <div style={{ fontFamily: "'Archivo Black', sans-serif", fontSize: 26, color: "var(--accent)", marginTop: 8 }}>{milestone} jours</div>
        <div style={{ fontFamily: "Inter", fontSize: 13, color: "var(--text-muted)", marginTop: 8 }}>
          Palier de série atteint — continue comme ça !
        </div>
      </div>
    </div>
  );
}

function BottomNav({ active, onChange }) {
  const items = [
    { key: "accueil", label: "Jours", icon: "calendar" },
    { key: "evolution", label: "Évolution", icon: "chart" },
    { key: "corps", label: "Corps", icon: "corps" },
    { key: "muscles", label: "Muscles", icon: "body" },
    { key: "chrono", label: "Chrono", icon: "timer" },
  ];
  return (
    <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "var(--surface)", borderTop: "1px solid var(--surface-raised)", display: "flex", justifyContent: "center", zIndex: 10 }}>
      <div style={{ maxWidth: 640, width: "100%", display: "flex" }}>
        {items.map((it) => {
          const isActive = active === it.key;
          return (
            <button
              key={it.key}
              onClick={() => onChange(it.key)}
              style={{ flex: 1, border: "none", background: "none", padding: "10px 0 12px", display: "flex", flexDirection: "column", alignItems: "center", gap: 3, cursor: "pointer", color: isActive ? "var(--accent)" : "var(--text-muted)" }}
            >
              <NavIcon type={it.icon} active={isActive} />
              <span style={{ fontFamily: "Inter", fontSize: 10.5, fontWeight: 700 }}>{it.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function NavIcon({ type, active }) {
  const c = active ? "var(--accent)" : "var(--text-muted)";
  const common = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none" };
  if (type === "calendar")
    return (
      <svg {...common}>
        <rect x="4" y="5" width="16" height="15" rx="2" stroke={c} strokeWidth="2" />
        <line x1="4" y1="10" x2="20" y2="10" stroke={c} strokeWidth="2" />
        <line x1="8" y1="3" x2="8" y2="7" stroke={c} strokeWidth="2" strokeLinecap="round" />
        <line x1="16" y1="3" x2="16" y2="7" stroke={c} strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  if (type === "chart")
    return (
      <svg {...common}>
        <line x1="5" y1="20" x2="5" y2="12" stroke={c} strokeWidth="2.5" strokeLinecap="round" />
        <line x1="12" y1="20" x2="12" y2="6" stroke={c} strokeWidth="2.5" strokeLinecap="round" />
        <line x1="19" y1="20" x2="19" y2="15" stroke={c} strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  if (type === "corps")
    return (
      <svg {...common}>
        <path d="M4 7h16M4 17h16" stroke={c} strokeWidth="2" strokeLinecap="round" />
        <path d="M8 4v6M16 14v6" stroke={c} strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  if (type === "timer")
    return (
      <svg {...common}>
        <circle cx="12" cy="13" r="8" stroke={c} strokeWidth="2" />
        <path d="M12 13 L12 8" stroke={c} strokeWidth="2" strokeLinecap="round" />
        <path d="M12 13 L15.5 15" stroke={c} strokeWidth="2" strokeLinecap="round" />
        <line x1="10" y1="2" x2="14" y2="2" stroke={c} strokeWidth="2" strokeLinecap="round" />
        <line x1="12" y1="2" x2="12" y2="5" stroke={c} strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg {...common}>
      <circle cx="12" cy="5" r="2.4" stroke={c} strokeWidth="2" />
      <path d="M12 8 L12 15" stroke={c} strokeWidth="2" strokeLinecap="round" />
      <path d="M7 11 L12 9 L17 11" stroke={c} strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M12 15 L8 21" stroke={c} strokeWidth="2" strokeLinecap="round" />
      <path d="M12 15 L16 21" stroke={c} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// ---------- Chrono : minuteur de repos entre les séries ----------
// Gourde de sport façon Basic-Fit : silhouette large, bouchon vissé, anse —
// remplie en orange quand elle est comptée, contour seul sinon.
function BottleIcon({ filled, size = 30 }) {
  const fillColor = filled ? "var(--accent)" : "none";
  const strokeColor = filled ? "var(--accent-dark)" : "var(--text-muted)";
  return (
    <svg width={size} height={size * 1.3} viewBox="0 0 40 52">
      {/* bouchon */}
      <rect x="15" y="2" width="10" height="6" rx="1.5" fill={fillColor} stroke={strokeColor} strokeWidth="2" />
      {/* col */}
      <rect x="16" y="8" width="8" height="7" fill={fillColor} stroke={strokeColor} strokeWidth="2" />
      {/* corps de la gourde */}
      <path
        d="M12 15 H28 Q30 15 30 18 L30 44 Q30 50 20 50 Q10 50 10 44 L10 18 Q10 15 12 15 Z"
        fill={fillColor}
        stroke={strokeColor}
        strokeWidth="2"
      />
      {/* anse */}
      <path d="M27 20 Q34 22 34 28 Q34 33 28 33" fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
      {/* bande façon logo, seulement visible quand pleine */}
      {filled && <rect x="10" y="30" width="20" height="5" fill="#12161A" opacity="0.18" />}
    </svg>
  );
}

function ChronoView({ duration, remaining, running, autoReturn, setDuration, setRemaining, setRunning, setAutoReturn, waterEnabled, waterRemaining, onToggleWater, bottleCount, onSetBottles, onAddBottle, onRemoveBottle, onBackToSession }) {
  const PRESETS = [20, 30, 60, 90, 120, 180];

  const choosePreset = (s) => {
    setAutoReturn(false);
    setDuration(s);
    setRemaining(s);
    setRunning(false);
  };

  const adjust = (delta) => {
    const next = Math.max(5, remaining + delta);
    setRemaining(next);
    setDuration(next);
  };

  const toggle = () => {
    if (remaining === 0) {
      setRemaining(duration);
      setRunning(true);
    } else {
      setRunning((r) => !r);
    }
  };

  const reset = () => {
    setAutoReturn(false);
    setRunning(false);
    setRemaining(duration);
  };

  const pct = duration > 0 ? remaining / duration : 0;
  const R = 90;
  const C = 2 * Math.PI * R;
  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      {autoReturn && (
        <div style={{ fontFamily: "Inter", fontSize: 11.5, color: "var(--accent)", fontWeight: 700, marginBottom: 10, textAlign: "center" }}>
          ⏱ Repos auto — retour à ta séance à la fin
        </div>
      )}
      <div className="track-bg" style={{ borderRadius: 20, padding: "30px 20px", width: "100%", display: "flex", flexDirection: "column", alignItems: "center", position: "relative", overflow: "hidden" }}>
        {/* petites touches déco pour ne pas laisser le fond trop vide */}
        <div style={{ position: "absolute", pointerEvents: "none", top: 14, left: 16, opacity: 0.22 }}>
          <Pictogram icon="dumbbell" size={26} />
        </div>
        <div style={{ position: "absolute", pointerEvents: "none", top: 14, right: 16, opacity: 0.22, transform: "scaleX(-1)" }}>
          <Pictogram icon="dumbbell" size={26} />
        </div>
        <div style={{ position: "absolute", pointerEvents: "none", bottom: 10, left: "50%", transform: "translateX(-50%)", opacity: 0.14, fontSize: 46, lineHeight: 1 }}>
          ⏱
        </div>

        {/* anneaux concentriques discrets derrière le cercle, pour la profondeur */}
        <svg width="260" height="260" viewBox="0 0 260 260" style={{ position: "absolute", pointerEvents: "none", top: 14, opacity: 0.25 }}>
          <circle cx="130" cy="130" r="118" fill="none" stroke="var(--accent)" strokeWidth="1" strokeDasharray="2 6" />
          <circle cx="130" cy="130" r="128" fill="none" stroke="var(--accent)" strokeWidth="1" strokeDasharray="1 8" />
        </svg>

        <div style={{ position: "relative", width: 220, height: 220 }}>
          <svg width="220" height="220" viewBox="0 0 220 220">
            <circle cx="110" cy="110" r={R} fill="none" stroke="var(--surface-raised)" strokeWidth="12" />
            <circle
              cx="110"
              cy="110"
              r={R}
              fill="none"
              stroke={remaining === 0 ? "var(--success)" : "var(--accent)"}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - pct)}
              transform="rotate(-90 110 110)"
              style={{ transition: "stroke-dashoffset 1s linear, stroke 0.3s ease" }}
            />
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            <div style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 40, fontWeight: 700, color: "var(--text)" }}>{mm}:{ss}</div>
            <div style={{ fontFamily: "Inter", fontSize: 11, color: "var(--text-muted)", marginTop: 2, textTransform: "uppercase", letterSpacing: "0.5px" }}>
              {remaining === 0 ? "Repos terminé" : running ? "Repos en cours" : "En pause"}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 22 }}>
          <button onClick={() => adjust(-15)} style={roundBtnStyle}>−15s</button>
          <button
            onClick={toggle}
            style={{
              border: "none",
              borderRadius: "50%",
              width: 64,
              height: 64,
              fontSize: 22,
              cursor: "pointer",
              background: running ? "var(--surface-raised)" : "linear-gradient(120deg, var(--accent), var(--accent-dark))",
              color: running ? "var(--text)" : "#12161A",
              boxShadow: running ? "none" : "0 6px 18px rgba(243,113,33,0.3)",
            }}
          >
            {running ? "⏸" : "▶"}
          </button>
          <button onClick={() => adjust(15)} style={roundBtnStyle}>+15s</button>
        </div>

        <button onClick={reset} style={{ border: "none", background: "none", color: "var(--text-muted)", fontFamily: "Inter", fontSize: 11.5, marginTop: 14, cursor: "pointer", textDecoration: "underline" }}>
          Réinitialiser
        </button>
        {autoReturn && onBackToSession && (
          <button
            onClick={onBackToSession}
            style={{ marginTop: 14, border: "1px solid var(--accent)", background: "transparent", color: "var(--accent)", borderRadius: 10, padding: "9px 16px", fontFamily: "Inter", fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}
          >
            Passer le repos et revenir à la séance
          </button>
        )}
      </div>

      <div style={{ display: "flex", gap: 6, marginTop: 20, flexWrap: "wrap", justifyContent: "center" }}>
        {PRESETS.map((s) => (
          <button
            key={s}
            onClick={() => choosePreset(s)}
            style={{
              border: duration === s ? "1px solid var(--accent)" : "1px solid var(--surface-raised)",
              borderRadius: 20,
              padding: "9px 11px",
              fontFamily: "Inter",
              fontWeight: 700,
              fontSize: 12.5,
              cursor: "pointer",
              background: duration === s ? "rgba(243,113,33,0.10)" : "var(--surface)",
              color: duration === s ? "var(--accent)" : "var(--text)",
            }}
          >
            {s === 180 ? "3min" : `${s}s`}
          </button>
        ))}
      </div>

      {/* Suivi d'eau — gourdes de 500ml, façon compteur Yazio */}
      <div style={{ width: "100%", background: "var(--surface)", borderRadius: 14, padding: "16px", marginTop: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12 }}>
          <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 13, color: "var(--text)" }}>💧 Suivi d'eau</div>
          <div style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 12, color: "var(--accent)", fontWeight: 700 }}>
            {bottleCount * WATER_BOTTLE_ML} / {WATER_GOAL_BOTTLES * WATER_BOTTLE_ML} ml
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "center", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
          {Array.from({ length: Math.max(bottleCount, WATER_GOAL_BOTTLES) }).map((_, i) => (
            <button
              key={i}
              onClick={() => onSetBottles(i < bottleCount ? i : i + 1)}
              style={{ border: "none", background: "none", cursor: "pointer", padding: 2 }}
              aria-label={`${i + 1} gourde${i > 0 ? "s" : ""}`}
            >
              <BottleIcon filled={i < bottleCount} size={30} />
            </button>
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14 }}>
          <button onClick={onRemoveBottle} disabled={bottleCount === 0} style={{ ...roundBtnStyle, opacity: bottleCount === 0 ? 0.4 : 1, width: 36, height: 36, padding: 0, fontSize: 16 }}>−</button>
          <span style={{ fontFamily: "Inter", fontSize: 11.5, color: "var(--text-muted)" }}>
            {bottleCount} gourde{bottleCount > 1 ? "s" : ""} (500 ml)
          </span>
          <button onClick={onAddBottle} style={{ ...roundBtnStyle, width: 36, height: 36, padding: 0, fontSize: 16, background: "var(--accent)", color: "#12161A" }}>+</button>
        </div>
      </div>

      {/* Rappel eau — repère toutes les 20 minutes, indépendant du repos entre séries */}
      <div style={{ width: "100%", background: "var(--surface)", borderRadius: 14, padding: "14px 16px", marginTop: 20 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 20 }}>💧</span>
            <div>
              <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 13, color: "var(--text)" }}>Rappel eau</div>
              <div style={{ fontFamily: "Inter", fontSize: 11, color: "var(--text-muted)" }}>
                {waterEnabled
                  ? `Prochain rappel dans ${String(Math.floor(waterRemaining / 60)).padStart(2, "0")}:${String(waterRemaining % 60).padStart(2, "0")}`
                  : "Se répète toutes les 20 min"}
              </div>
            </div>
          </div>
          <button
            onClick={onToggleWater}
            style={{
              width: 38,
              height: 22,
              borderRadius: 12,
              border: "none",
              background: waterEnabled ? "var(--accent)" : "var(--surface-raised)",
              position: "relative",
              cursor: "pointer",
              transition: "background 0.2s ease",
              flexShrink: 0,
            }}
            aria-label="Activer le rappel eau"
          >
            <span
              style={{
                position: "absolute",
                top: 2,
                left: waterEnabled ? 18 : 2,
                width: 18,
                height: 18,
                borderRadius: "50%",
                background: waterEnabled ? "#12161A" : "var(--text-muted)",
                transition: "left 0.2s ease",
              }}
            />
          </button>
        </div>
      </div>

      <ChronoQuote />
    </div>
  );
}

function ChronoQuote() {
  const quotes = [
    "Le repos fait aussi partie de la performance.",
    "Respire, hydrate-toi, la prochaine série t'attend.",
    "Chaque seconde de repos compte pour la suivante.",
    "La récupération, c'est où le muscle se construit.",
    "Patience — la charge suivante sera meilleure.",
  ];
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
  const quote = quotes[dayOfYear % quotes.length];
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 24, opacity: 0.7 }}>
      <span style={{ fontSize: 14 }}>🔥</span>
      <span style={{ fontFamily: "Inter", fontSize: 11.5, fontStyle: "italic", color: "var(--text-muted)" }}>{quote}</span>
    </div>
  );
}
const roundBtnStyle = {
  border: "none",
  borderRadius: 20,
  padding: "9px 14px",
  fontFamily: "Inter",
  fontWeight: 600,
  fontSize: 12.5,
  background: "var(--surface-raised)",
  color: "var(--text)",
  cursor: "pointer",
};

// ---------- Évolution : vue d'ensemble de tous les poids suivis ----------
// Génère une image récap (canvas) et propose de la partager/télécharger.
function ShareRecapButton({ streak, prCount, upCount }) {
  const canvasRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const generate = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const W = 800, H = 1000;
    canvas.width = W;
    canvas.height = H;

    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, "#181C20");
    bgGrad.addColorStop(1, "#0F1114");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#F37121";
    ctx.font = "700 34px Inter, sans-serif";
    ctx.fillText("MA SEMAINE", 50, 100);
    ctx.fillStyle = "#8B9199";
    ctx.font = "500 20px Inter, sans-serif";
    ctx.fillText("Récap d'entraînement", 50, 132);

    const stats = [
      { label: "Jours de série", value: `🔥 ${streak}` },
      { label: "Records battus", value: `🏆 ${prCount}` },
      { label: "Exercices en progrès", value: String(upCount || 0) },
    ];
    let y = 220;
    stats.forEach((s) => {
      ctx.fillStyle = "#1C2024";
      roundRect(ctx, 50, y, W - 100, 130, 18);
      ctx.fill();
      ctx.fillStyle = "#8B9199";
      ctx.font = "600 18px Inter, sans-serif";
      ctx.fillText(s.label.toUpperCase(), 78, y + 42);
      ctx.fillStyle = "#F5F6F3";
      ctx.font = "700 52px Inter, sans-serif";
      ctx.fillText(s.value, 78, y + 96);
      y += 160;
    });

    ctx.fillStyle = "#454D54";
    ctx.font = "500 16px Inter, sans-serif";
    ctx.fillText("Généré depuis mon appli sport", 50, H - 40);
  };

  const roundRect = (ctx, x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  const handleShare = async () => {
    setBusy(true);
    try {
      generate();
      const canvas = canvasRef.current;
      canvas.toBlob(async (blob) => {
        if (!blob) { setBusy(false); return; }
        const file = new File([blob], "recap-sport.png", { type: "image/png" });
        if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ files: [file], title: "Mon récap sport" });
          } catch (e) {}
        } else {
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = "recap-sport.png";
          a.click();
          URL.revokeObjectURL(url);
        }
        setBusy(false);
      }, "image/png");
    } catch (e) {
      setBusy(false);
    }
  };

  return (
    <div>
      <canvas ref={canvasRef} style={{ display: "none" }} />
      <button
        onClick={handleShare}
        disabled={busy}
        style={{
          width: "100%",
          border: "1px solid var(--accent)",
          borderRadius: 12,
          padding: "12px 0",
          fontFamily: "Inter",
          fontWeight: 700,
          fontSize: 13,
          cursor: busy ? "default" : "pointer",
          background: "rgba(243,113,33,0.08)",
          color: "var(--accent)",
        }}
      >
        {busy ? "Génération…" : "🔗 Partager mon récap"}
      </button>
    </div>
  );
}

// ---------- Muscles : silhouette montrant les zones travaillées ----------
const GROUP_TO_ZONE = {
  "Pecs & Triceps": ["chest", "triceps"],
  "Dos & Biceps": ["back", "arms", "forearms"],
  "Jambes": ["legs", "calves", "hamstrings", "glutes"],
  "Épaules": ["shoulders"],
  "Abdos": ["abs"],
  "Cardio": [],
};

function FrontBackToggle({ view, setView }) {
  return (
    <div style={{ display: "flex", gap: 6, marginTop: 14, background: "var(--surface-raised)", borderRadius: 20, padding: 4 }}>
      {[
        { key: "front", label: "Face" },
        { key: "back", label: "Dos" },
      ].map((o) => (
        <button
          key={o.key}
          onClick={() => setView(o.key)}
          style={{
            border: "none",
            borderRadius: 16,
            padding: "6px 16px",
            fontFamily: "Inter",
            fontWeight: 700,
            fontSize: 11.5,
            cursor: "pointer",
            background: view === o.key ? "var(--accent)" : "transparent",
            color: view === o.key ? "#12161A" : "var(--text-muted)",
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function MusclesView({ program, validatedDays, today }) {
  // Semaine en cours (lundi -> aujourd'hui), pour savoir quels groupes ont déjà été validés.
  const todayIdx = WEEKDAYS.indexOf(today);
  const weekSoFar = WEEKDAYS.slice(0, todayIdx + 1);
  const trainedGroupsThisWeek = new Set();
  const dayStatus = weekSoFar.map((day) => {
    const block = program.find((b) => b.weekday === day);
    const iso = isoOfWeekday(day, today, todayIdx);
    const done = block ? validatedDays.includes(iso) : null;
    if (block && done) trainedGroupsThisWeek.add(block.group);
    return { day, block, done };
  });

  const todayBlock = program.find((b) => b.weekday === today);
  const zonesToday = new Set(todayBlock ? GROUP_TO_ZONE[todayBlock.group] || [] : []);
  const zonesWeek = new Set(Array.from(trainedGroupsThisWeek).flatMap((g) => GROUP_TO_ZONE[g] || []));
  const [view, setView] = useState("front");

  return (
    <div>
      {todayBlock && (
        <div style={{ fontFamily: "Inter", fontSize: 12.5, color: "var(--accent)", fontWeight: 700, marginBottom: 10, textAlign: "center" }}>
          Aujourd'hui : {todayBlock.group}
        </div>
      )}
      <div className="track-bg" style={{ borderRadius: 20, padding: "22px 10px 14px", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <BodySilhouette highlightToday={zonesToday} highlightWeek={zonesWeek} view={view} />
        <FrontBackToggle view={view} setView={setView} />
      </div>

      <div style={{ display: "flex", gap: 14, justifyContent: "center", marginTop: 12, marginBottom: 22 }}>
        <LegendDot color="#FF8A3D" label="Aujourd'hui" />
        <LegendDot color="rgba(232,54,42,0.4)" label="Cette semaine" />
      </div>

      <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 12, letterSpacing: "0.4px", color: "var(--text-muted)", marginBottom: 10, textTransform: "uppercase" }}>
        Ta semaine
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {WEEKDAYS.map((day) => {
          const block = program.find((b) => b.weekday === day);
          const isPast = WEEKDAYS.indexOf(day) <= todayIdx;
          const iso = isPast ? isoOfWeekday(day, today, todayIdx) : null;
          const done = iso ? validatedDays.includes(iso) : false;
          return (
            <div key={day} style={{ display: "flex", alignItems: "center", gap: 10, background: "var(--surface)", borderRadius: 10, padding: "9px 12px" }}>
              <span style={{ fontFamily: "Inter", fontSize: 12.5, fontWeight: 600, color: "var(--text)", width: 78 }}>{day}</span>
              {block ? (
                <>
                  <MachineThumb group={block.group} size={26} />
                  <span style={{ fontFamily: "Inter", fontSize: 12, color: "var(--text-muted)", flex: 1 }}>{block.group}</span>
                  {isPast && <span style={{ fontSize: 14 }}>{done ? "✅" : "⬜"}</span>}
                </>
              ) : (
                <span style={{ fontFamily: "Inter", fontSize: 12, color: "var(--text-muted)" }}>💤 Repos</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function isoOfWeekday(day, today, todayIdx) {
  const dayIdx = WEEKDAYS.indexOf(day);
  const diff = dayIdx - todayIdx;
  const d = new Date();
  d.setDate(d.getDate() + diff);
  return localISO(d);
}

function LegendDot({ color, label }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <span style={{ width: 10, height: 10, borderRadius: "50%", background: color, display: "inline-block" }} />
      <span style={{ fontFamily: "Inter", fontSize: 11, color: "var(--text-muted)" }}>{label}</span>
    </div>
  );
}

function BodySilhouette({ highlightToday, highlightWeek, width = 180, view = "front" }) {
  // Contours seuls par défaut (pas de remplissage, juste le tracé) — seule
  // la zone travaillée par l'exercice se colore, en orange/rouge vif.
  const fillFor = (zone) => {
    if (highlightToday.has(zone)) return "url(#highlightGrad)";
    if (highlightWeek.has(zone)) return "rgba(232,54,42,0.4)";
    return "none";
  };
  const bodyFill = "none";
  const strokeBase = "#9AA1A8";
  const fiberColor = (zone) => (highlightToday.has(zone) ? "#8A2A1A" : "#9AA1A8");
  const fiberOpacity = (zone) => (highlightToday.has(zone) ? 0.5 : highlightWeek.has(zone) ? 0.35 : 0);
  const height = Math.round(width * (320 / 200));
  const isBack = view === "back";

  // Pose debout, bras légèrement écartés, jambes séparées — comme sur la
  // planche anatomique de référence. Les membres sont coupés au coude/genou
  // pour distinguer biceps/triceps des avant-bras, et quadriceps/ischios des
  // mollets. Chemins réutilisés pour le remplissage et le découpage des
  // lignes de fibres.
  const upperArmL = "M63 53 Q37 66 30 108 L47 124 Q55 98 69 67 Z";
  const foreArmL = "M32 108 Q28 138 29 168 Q29 178 37 180 Q46 178 44 166 Q47 142 47 124 Z";
  const upperArmR = "M137 53 Q163 66 170 108 L153 124 Q145 98 131 67 Z";
  const foreArmR = "M168 108 Q172 138 171 168 Q171 178 163 180 Q154 178 156 166 Q153 142 153 124 Z";
  const thighL = "M73 168 Q57 196 63 232 L87 232 Q92 196 89 168 Z";
  const calfL = "M63 232 L60 250 Q55 282 61 306 L83 306 Q88 282 82 250 L87 232 Z";
  const thighR = "M127 168 Q143 196 137 232 L113 232 Q108 196 111 168 Z";
  const calfR = "M137 232 L140 250 Q145 282 139 306 L117 306 Q112 282 118 250 L113 232 Z";
  const chest = "M69 63 Q100 78 131 63 L124 100 Q100 111 76 100 Z";
  const back = "M67 60 Q100 74 133 60 L128 128 Q100 141 72 128 Z";
  const glutes = "M76 130 Q100 121 124 130 L120 168 Q100 177 80 168 Z";

  // Selon la vue, le haut du bras est biceps ou triceps, et le haut de la
  // jambe est quadriceps ou ischio-jambiers — même silhouette, autre muscle.
  const upperArmZone = isBack ? "triceps" : "arms";
  const thighZone = isBack ? "hamstrings" : "legs";

  return (
    <svg width={width} height={height} viewBox="0 0 200 320">
      <defs>
        <linearGradient id="highlightGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FF8A3D" />
          <stop offset="100%" stopColor="#E8362A" />
        </linearGradient>
        <clipPath id="clipThighL"><path d={thighL} /></clipPath>
        <clipPath id="clipThighR"><path d={thighR} /></clipPath>
        <clipPath id="clipCalfL"><path d={calfL} /></clipPath>
        <clipPath id="clipCalfR"><path d={calfR} /></clipPath>
        <clipPath id="clipUpperArmL"><path d={upperArmL} /></clipPath>
        <clipPath id="clipUpperArmR"><path d={upperArmR} /></clipPath>
        <clipPath id="clipForeArmL"><path d={foreArmL} /></clipPath>
        <clipPath id="clipForeArmR"><path d={foreArmR} /></clipPath>
        <clipPath id="clipChest"><path d={chest} /></clipPath>
        <clipPath id="clipBack"><path d={back} /></clipPath>
        <clipPath id="clipGlutes"><path d={glutes} /></clipPath>
        <clipPath id="clipShoulderL"><ellipse cx="65" cy="57" rx="15" ry="12" /></clipPath>
        <clipPath id="clipShoulderR"><ellipse cx="135" cy="57" rx="15" ry="12" /></clipPath>
      </defs>

      {/* Tête, cou, torse — silhouette de base, même dégradé grisé */}
      <circle cx="100" cy="24" r="17" fill={bodyFill} stroke={strokeBase} strokeWidth="2" />
      <rect x="92" y="37" width="16" height="12" fill={bodyFill} stroke={strokeBase} strokeWidth="1.5" />
      <path d="M62 50 Q100 40 138 50 L131 130 Q100 148 69 130 Z" fill={bodyFill} stroke={strokeBase} strokeWidth="2" />
      <path d="M69 130 Q100 145 131 130 L126 165 Q100 178 74 165 Z" fill={bodyFill} stroke={strokeBase} strokeWidth="2" />
      {/* Mains et pieds */}
      <ellipse cx="33" cy="184" rx="9" ry="12" fill={bodyFill} stroke={strokeBase} strokeWidth="1.5" />
      <ellipse cx="167" cy="184" rx="9" ry="12" fill={bodyFill} stroke={strokeBase} strokeWidth="1.5" />
      <ellipse cx="72" cy="311" rx="15" ry="7" fill={bodyFill} stroke={strokeBase} strokeWidth="1.5" />
      <ellipse cx="128" cy="311" rx="15" ry="7" fill={bodyFill} stroke={strokeBase} strokeWidth="1.5" />

      {/* Cuisses (quadriceps / ischio-jambiers) — agencement parallèle */}
      {[thighL, thighR].map((d, i) => (
        <g key={i}>
          <path d={d} fill={fillFor(thighZone)} stroke={strokeBase} strokeWidth="2" style={{ transition: "fill 0.3s ease" }} />
          <g clipPath={`url(#clipThigh${i === 0 ? "L" : "R"})`} stroke={fiberColor(thighZone)} strokeWidth="1.2" opacity={fiberOpacity(thighZone)}>
            {[0, 1, 2].map((n) => (
              <line key={n} x1={68 + i * 60 + n * 8} y1="172" x2={66 + i * 62 + n * 8} y2="230" />
            ))}
          </g>
        </g>
      ))}

      {/* Mollets — agencement penné (faisceaux courts, tendon d'Achille) */}
      {[calfL, calfR].map((d, i) => (
        <g key={i}>
          <path d={d} fill={fillFor("calves")} stroke={strokeBase} strokeWidth="2" style={{ transition: "fill 0.3s ease" }} />
          <g clipPath={`url(#clipCalf${i === 0 ? "L" : "R"})`} stroke={fiberColor("calves")} strokeWidth="1.2" opacity={fiberOpacity("calves")}>
            {[0, 1, 2].map((n) => (
              <line key={n} x1={100 - 30 + i * 60} y1={238 + n * 14} x2={100 - 22 + i * 44} y2={296} />
            ))}
          </g>
        </g>
      ))}

      {/* Haut du bras (biceps / triceps) — agencement parallèle */}
      {[upperArmL, upperArmR].map((d, i) => (
        <g key={i}>
          <path d={d} fill={fillFor(upperArmZone)} stroke={strokeBase} strokeWidth="2" style={{ transition: "fill 0.3s ease" }} />
          <g clipPath={`url(#clipUpperArm${i === 0 ? "L" : "R"})`} stroke={fiberColor(upperArmZone)} strokeWidth="1.2" opacity={fiberOpacity(upperArmZone)}>
            {[0, 1, 2].map((n) => (
              <line key={n} x1={37 + i * 126 + n * 8} y1="62" x2={41 + i * 118 + n * 8} y2="122" />
            ))}
          </g>
        </g>
      ))}

      {/* Avant-bras — agencement penné */}
      {[foreArmL, foreArmR].map((d, i) => (
        <g key={i}>
          <path d={d} fill={fillFor("forearms")} stroke={strokeBase} strokeWidth="2" style={{ transition: "fill 0.3s ease" }} />
          <g clipPath={`url(#clipForeArm${i === 0 ? "L" : "R"})`} stroke={fiberColor("forearms")} strokeWidth="1.1" opacity={fiberOpacity("forearms")}>
            {[0, 1].map((n) => (
              <line key={n} x1={34 + i * 128 + n * 8} y1="115" x2={38 + i * 122 + n * 8} y2="176" />
            ))}
          </g>
        </g>
      ))}

      {/* Épaules — agencement circulaire (deltoïde multipenné) */}
      {[
        { cx: 65, clip: "clipShoulderL" },
        { cx: 135, clip: "clipShoulderR" },
      ].map((s, i) => (
        <g key={i}>
          <ellipse cx={s.cx} cy="57" rx="15" ry="12" fill={fillFor("shoulders")} stroke={strokeBase} strokeWidth="2" style={{ transition: "fill 0.3s ease" }} />
          <g clipPath={`url(#${s.clip})`} stroke={fiberColor("shoulders")} strokeWidth="1.1" opacity={fiberOpacity("shoulders")}>
            {[4, 7, 10].map((r, n) => (
              <circle key={n} cx={s.cx} cy="57" r={r} fill="none" />
            ))}
          </g>
        </g>
      ))}

      {isBack ? (
        <>
          {/* Dos — grand dorsal + trapèzes, agencement convergent */}
          <path d={back} fill={fillFor("back")} stroke={strokeBase} strokeWidth="2" style={{ transition: "fill 0.3s ease" }} />
          <g clipPath="url(#clipBack)" stroke={fiberColor("back")} strokeWidth="1.2" opacity={fiberOpacity("back")}>
            {[74, 85, 100, 115, 126].map((x, n) => (
              <line key={n} x1={x} y1={n <= 2 ? 65 : 122} x2="100" y2="94" />
            ))}
          </g>
          {/* Fessiers */}
          <path d={glutes} fill={fillFor("glutes")} stroke={strokeBase} strokeWidth="2" style={{ transition: "fill 0.3s ease" }} />
          <g clipPath="url(#clipGlutes)" stroke={fiberColor("glutes")} strokeWidth="1.1" opacity={fiberOpacity("glutes")}>
            <circle cx="88" cy="148" r="10" fill="none" />
            <circle cx="112" cy="148" r="10" fill="none" />
          </g>
        </>
      ) : (
        <>
          {/* Pecs — agencement convergent (origine large, tendon unique) */}
          <path d={chest} fill={fillFor("chest")} stroke={strokeBase} strokeWidth="2" style={{ transition: "fill 0.3s ease" }} />
          <g clipPath="url(#clipChest)" stroke={fiberColor("chest")} strokeWidth="1.2" opacity={fiberOpacity("chest")}>
            {[76, 87, 100, 113, 124].map((x, n) => (
              <line key={n} x1={x} y1={n <= 2 ? 65 : 98} x2="100" y2="88" />
            ))}
          </g>
          {/* Abdos — segments séparés par les tendons (linea alba) */}
          <rect x="80" y="108" width="40" height="38" rx="5" fill={fillFor("abs")} stroke={strokeBase} strokeWidth="2" style={{ transition: "fill 0.3s ease" }} />
          <line x1="100" y1="108" x2="100" y2="146" stroke={strokeBase} strokeWidth="1.5" />
          <line x1="80" y1="121" x2="120" y2="121" stroke={strokeBase} strokeWidth="1.5" />
          <line x1="80" y1="134" x2="120" y2="134" stroke={strokeBase} strokeWidth="1.5" />
        </>
      )}
    </svg>
  );
}

function NathanView({ onLoad, isLoaded }) {
  return <ProgramInfoView info={NATHAN_INFO} programData={NATHAN_PROGRAM} onLoad={onLoad} isLoaded={isLoaded} />;
}

function DavidView({ onLoad, isLoaded }) {
  return <ProgramInfoView info={DAVID_INFO} programData={DAVID_PROGRAM} onLoad={onLoad} isLoaded={isLoaded} />;
}

function ProgramInfoView({ info, programData, onLoad, isLoaded }) {
  return (
    <div>
      <div style={{ textAlign: "center", marginBottom: 18 }}>
        <div style={{ fontSize: 34 }}>📋</div>
        <div style={{ fontFamily: "'Archivo Black', sans-serif", fontSize: 20, color: "var(--text)", marginTop: 6 }}>{info.title}</div>
        <div style={{ fontFamily: "Inter", fontSize: 12.5, color: "var(--accent)", fontWeight: 600, marginTop: 4 }}>{info.cycle}</div>
        <div style={{ fontFamily: "Inter", fontSize: 12, color: "var(--text-muted)", marginTop: 8, lineHeight: 1.5 }}>{info.objectif}</div>
      </div>

      <button
        onClick={onLoad}
        style={{
          width: "100%",
          border: "none",
          borderRadius: 14,
          padding: "15px 0",
          fontFamily: "Inter",
          fontWeight: 700,
          fontSize: 14,
          cursor: "pointer",
          background: "linear-gradient(120deg, var(--accent), var(--accent-dark))",
          color: "#12161A",
          boxShadow: "0 6px 18px rgba(243,113,33,0.25)",
          marginBottom: 22,
        }}
      >
        {isLoaded ? "✅ Déjà chargé — recharger cette semaine" : "Charger ce programme dans ma semaine"}
      </button>

      {programData.map((block) => (
        <div key={block.id} style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
            <MachineThumb group={block.group} size={30} />
            <div>
              <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 13.5, color: "var(--text)" }}>{block.weekday} — {block.group}</div>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {block.exercises.map((ex) => (
              <div key={ex.id} style={{ background: "var(--surface)", borderRadius: 10, padding: "10px 12px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <span style={{ fontFamily: "Inter", fontWeight: 600, fontSize: 12.5, color: "var(--text)" }}>{ex.name}</span>
                  <span style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 11, color: "var(--accent)", fontWeight: 700 }}>{ex.sets > 1 ? `${ex.sets} × ${ex.reps}` : ex.reps}</span>
                </div>
                {ex.rest && ex.rest !== "—" && (
                  <div style={{ fontFamily: "Inter", fontSize: 10.5, color: "var(--text-muted)", marginTop: 2 }}>Repos : {ex.rest}</div>
                )}
                {ex.note && (
                  <div style={{ fontFamily: "Inter", fontSize: 11, color: "var(--text-muted)", marginTop: 4, lineHeight: 1.4, fontStyle: "italic" }}>{ex.note}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}

      <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 12, letterSpacing: "0.4px", color: "var(--text-muted)", marginBottom: 10, textTransform: "uppercase" }}>
        Consignes importantes
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 20 }}>
        {info.consignes.map((c) => (
          <div key={c.label} style={{ background: "var(--surface)", borderRadius: 10, padding: "10px 12px" }}>
            <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 11.5, color: "var(--accent)" }}>{c.label}</div>
            <div style={{ fontFamily: "Inter", fontSize: 11.5, color: "var(--text-muted)", marginTop: 3, lineHeight: 1.4 }}>{c.text}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- Connexion admin (Supabase Auth) ----------
function AdminLoginView({ onLoggedIn }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleLogin = async () => {
    if (!SUPABASE_CONFIGURED) {
      setError("Configuration Supabase manquante — voir le guide de mise en place.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data = await supabaseLogin(email.trim(), password);
      onLoggedIn(data);
    } catch (e) {
      setError(e.message || "Connexion refusée");
    }
    setBusy(false);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 340, margin: "20px auto 0" }}>
      <div style={{ textAlign: "center", marginBottom: 6 }}>
        <div style={{ fontSize: 30 }}>🔐</div>
        <div style={{ fontFamily: "'Archivo Black', sans-serif", fontSize: 18, color: "var(--text)", marginTop: 6 }}>Espace coach</div>
        <div style={{ fontFamily: "Inter", fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>Connecte-toi pour gérer tes membres</div>
      </div>

      {!SUPABASE_CONFIGURED && (
        <div style={{ background: "var(--surface)", border: "1px solid var(--surface-raised)", borderRadius: 10, padding: 12, fontFamily: "Inter", fontSize: 11.5, color: "var(--text-muted)", lineHeight: 1.5 }}>
          ⚠️ La config Supabase (URL + clé) n'est pas encore renseignée dans le code (constantes <code>SUPABASE_URL</code> / <code>SUPABASE_ANON_KEY</code>).
        </div>
      )}

      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" style={inputStyle} autoCapitalize="none" />
      <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mot de passe" style={inputStyle} onKeyDown={(e) => e.key === "Enter" && handleLogin()} />

      {error && <div style={{ fontFamily: "Inter", fontSize: 11.5, color: "#FF6B5A" }}>{error}</div>}

      <button
        onClick={handleLogin}
        disabled={busy}
        style={{ border: "none", borderRadius: 12, padding: "13px 0", fontFamily: "Inter", fontWeight: 700, fontSize: 13.5, cursor: busy ? "default" : "pointer", background: "var(--accent)", color: "#12161A" }}
      >
        {busy ? "Connexion…" : "Se connecter"}
      </button>

      <div style={{ fontFamily: "Inter", fontSize: 10.5, color: "var(--text-muted)", textAlign: "center", lineHeight: 1.5 }}>
        Le compte se crée depuis le tableau de bord Supabase (Authentication → Add user), pas ici.
      </div>
    </div>
  );
}

// ---------- Panneau admin : liste des membres, invitation, programme, PDF ----------
// Résumé de progression d'un membre, tel que remonté automatiquement par
// son téléphone (streak, dernière séance, derniers poids par exercice).
function MemberProgress({ member }) {
  if (!member.progress_updated_at) {
    return (
      <div style={{ marginTop: 8, fontFamily: "Inter", fontSize: 11, color: "var(--text-muted)", fontStyle: "italic" }}>
        Pas encore de données — {member.name} n'a pas ouvert son lien ou n'a rien validé.
      </div>
    );
  }
  const summary = member.progress_summary || [];
  return (
    <div style={{ marginTop: 8, background: "var(--surface-raised)", borderRadius: 10, padding: "10px 12px" }}>
      <div style={{ display: "flex", gap: 14, marginBottom: summary.length ? 8 : 0 }}>
        <span style={{ fontFamily: "Inter", fontSize: 11.5, color: "var(--text)" }}>
          🔥 <strong>{member.streak || 0}</strong> jour{(member.streak || 0) > 1 ? "s" : ""}
        </span>
        {member.last_session_group && (
          <span style={{ fontFamily: "Inter", fontSize: 11.5, color: "var(--text-muted)" }}>
            Dernier : {member.last_session_group}
          </span>
        )}
        {member.last_validated_date && (
          <span style={{ fontFamily: "Inter", fontSize: 11.5, color: "var(--text-muted)" }}>
            le {member.last_validated_date}
          </span>
        )}
      </div>
      {summary.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {summary.slice(0, 6).map((s, i) => (
            <span key={i} style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 10, color: "var(--accent)", background: "rgba(243,113,33,0.12)", borderRadius: 8, padding: "3px 8px" }}>
              {s.name} · {s.weight}kg
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function AdminPanelView({ getToken, onLogout }) {
  const [members, setMembers] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [error, setError] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [copiedId, setCopiedId] = useState(null);

  const loadMembers = async () => {
    setLoadingList(true);
    try {
      const token = await getToken();
      const rows = await supabaseRequest("/rest/v1/members?select=*&order=created_at.desc", { token });
      setMembers(rows || []);
    } catch (e) {
      setError(e.message);
    }
    setLoadingList(false);
  };

  useEffect(() => {
    if (SUPABASE_CONFIGURED) loadMembers();
  }, []);

  const addMember = async () => {
    if (!name.trim() || !email.trim()) return;
    try {
      const code = makeInviteCode();
      const token = await getToken();
      await supabaseRequest("/rest/v1/members", {
        method: "POST",
        token,
        body: { invite_code: code, name: name.trim(), email: email.trim(), program_key: "aucun" },
      });
      setName("");
      setEmail("");
      setShowAdd(false);
      loadMembers();
    } catch (e) {
      setError(e.message);
    }
  };

  const updateMember = async (id, patch) => {
    try {
      const token = await getToken();
      await supabaseRequest(`/rest/v1/members?id=eq.${id}`, { method: "PATCH", token, body: patch });
      loadMembers();
    } catch (e) {
      setError(e.message);
    }
  };

  const deleteMember = async (id) => {
    try {
      const token = await getToken();
      await supabaseRequest(`/rest/v1/members?id=eq.${id}`, { method: "DELETE", token });
      loadMembers();
    } catch (e) {
      setError(e.message);
    }
  };

  const uploadPdf = async (id, file) => {
    try {
      const token = await getToken();
      const url = await supabaseUploadPdf(file, token);
      await updateMember(id, { pdf_url: url, pdf_name: file.name });
    } catch (e) {
      setError(e.message);
    }
  };

  const inviteText = (m) => {
    const link = `${window.location.origin}${window.location.pathname}?invite=${m.invite_code}`;
    return `Salut ${m.name} ! Voici ton programme : ${link}`;
  };

  const copyInvite = (m) => {
    navigator.clipboard?.writeText(inviteText(m));
    setCopiedId(m.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  if (!SUPABASE_CONFIGURED) {
    return (
      <div style={{ background: "var(--surface)", borderRadius: 12, padding: 16, fontFamily: "Inter", fontSize: 12.5, color: "var(--text-muted)", lineHeight: 1.6 }}>
        ⚠️ Configuration Supabase manquante. Renseigne <code>SUPABASE_URL</code> et <code>SUPABASE_ANON_KEY</code> en haut du fichier, après avoir créé ton projet Supabase et exécuté le script SQL fourni.
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 12 }}>
        <button onClick={onLogout} style={{ border: "none", background: "none", color: "var(--text-muted)", fontFamily: "Inter", fontSize: 11.5, cursor: "pointer", textDecoration: "underline" }}>
          Se déconnecter
        </button>
      </div>

      {error && (
        <div style={{ background: "rgba(255,107,90,0.1)", border: "1px solid #FF6B5A", borderRadius: 10, padding: 10, marginBottom: 12, fontFamily: "Inter", fontSize: 11.5, color: "#FF6B5A" }}>
          {error}
        </div>
      )}

      {!showAdd ? (
        <button onClick={() => setShowAdd(true)} style={createBtnStyle}>+ Inviter une personne</button>
      ) : (
        <div style={{ background: "var(--surface)", borderRadius: 12, padding: 14, marginBottom: 14, display: "flex", flexDirection: "column", gap: 8 }}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom" style={inputStyle} />
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" style={inputStyle} />
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={addMember} style={{ flex: 1, border: "none", borderRadius: 10, padding: "10px 0", fontFamily: "Inter", fontWeight: 700, fontSize: 12.5, cursor: "pointer", background: "var(--accent)", color: "#12161A" }}>
              Créer l'invitation
            </button>
            <button onClick={() => setShowAdd(false)} style={{ border: "none", borderRadius: 10, padding: "10px 14px", fontFamily: "Inter", fontSize: 12.5, cursor: "pointer", background: "var(--surface-raised)", color: "var(--text)" }}>
              Annuler
            </button>
          </div>
        </div>
      )}

      <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 10 }}>
        {loadingList && <div style={{ fontFamily: "Inter", fontSize: 12, color: "var(--text-muted)" }}>Chargement…</div>}
        {!loadingList && members.length === 0 && (
          <div style={{ fontFamily: "Inter", fontSize: 12, color: "var(--text-muted)", textAlign: "center", padding: 20 }}>Aucun membre pour l'instant.</div>
        )}
        {members.map((m) => (
          <div key={m.id} style={{ background: "var(--surface)", borderRadius: 12, padding: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 13.5, color: "var(--text)" }}>{m.name}</div>
                <div style={{ fontFamily: "Inter", fontSize: 11, color: "var(--text-muted)" }}>{m.email}</div>
              </div>
              <button onClick={() => deleteMember(m.id)} style={{ border: "none", background: "none", color: "var(--text-muted)", fontSize: 11, cursor: "pointer", textDecoration: "underline" }}>
                Supprimer
              </button>
            </div>

            <MemberProgress member={m} />

            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
              {[
                { key: "aucun", label: "Aucun" },
                { key: "nathan", label: "NathanFourmi" },
                { key: "david", label: "DavidFourmi" },
              ].map((p) => (
                <button
                  key={p.key}
                  onClick={() => updateMember(m.id, { program_key: p.key })}
                  style={{
                    border: "none",
                    borderRadius: 16,
                    padding: "6px 12px",
                    fontFamily: "Inter",
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: "pointer",
                    background: m.program_key === p.key ? "var(--accent)" : "var(--surface-raised)",
                    color: m.program_key === p.key ? "#12161A" : "var(--text-muted)",
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
              <label style={{ flex: 1, border: "1px dashed var(--surface-raised)", borderRadius: 10, padding: "8px 10px", fontFamily: "Inter", fontSize: 11, color: "var(--text-muted)", cursor: "pointer", textAlign: "center" }}>
                {m.pdf_name ? `📄 ${m.pdf_name}` : "📄 Joindre un PDF"}
                <input
                  type="file"
                  accept="application/pdf"
                  style={{ display: "none" }}
                  onChange={(e) => e.target.files[0] && uploadPdf(m.id, e.target.files[0])}
                />
              </label>
            </div>

            <button
              onClick={() => copyInvite(m)}
              style={{ width: "100%", marginTop: 10, border: "none", borderRadius: 10, padding: "9px 0", fontFamily: "Inter", fontWeight: 700, fontSize: 12, cursor: "pointer", background: "var(--surface-raised)", color: "var(--accent)" }}
            >
              {copiedId === m.id ? "✓ Copié — colle-le dans ton email/SMS" : "🔗 Copier le lien d'invitation"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}


function AccueilView({ program, today, streak, validatedDays, countedDays, frozenDays, missedDay, freezesLeftFor, onToggleFreeze, remindersEnabled, toggleReminders, onOpenDay, onOpenNathan, onOpenDavid, onOpenAdmin, memberInfo, memberBanner, onApplyMemberProgram, onDismissMemberBanner }) {
  const [showCalendar, setShowCalendar] = useState(false);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {memberBanner && memberInfo && (
        <div
          style={{
            border: "1px solid var(--accent)",
            borderRadius: 14,
            padding: "14px",
            marginBottom: 2,
            background: "linear-gradient(120deg, rgba(243,113,33,0.16), rgba(243,113,33,0.03))",
          }}
        >
          <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 13.5, color: "var(--text)", marginBottom: 4 }}>
            👋 Salut {memberInfo.name} !
          </div>
          <div style={{ fontFamily: "Inter", fontSize: 12, color: "var(--text-muted)", marginBottom: 10, lineHeight: 1.4 }}>
            Ton coach t'a assigné un programme{memberInfo.pdf_url ? " avec un PDF" : ""}.
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={onApplyMemberProgram}
              style={{ flex: 1, border: "none", borderRadius: 10, padding: "10px 0", fontFamily: "Inter", fontWeight: 700, fontSize: 12.5, cursor: "pointer", background: "var(--accent)", color: "#12161A" }}
            >
              Charger mon programme
            </button>
            {memberInfo.pdf_url && (
              <a
                href={memberInfo.pdf_url}
                target="_blank"
                rel="noreferrer"
                style={{ display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid var(--surface-raised)", borderRadius: 10, padding: "10px 14px", fontFamily: "Inter", fontWeight: 600, fontSize: 12.5, color: "var(--text)", textDecoration: "none" }}
              >
                📄 PDF
              </a>
            )}
            <button onClick={onDismissMemberBanner} style={{ border: "none", background: "none", color: "var(--text-muted)", fontSize: 16, cursor: "pointer" }} aria-label="Fermer">✕</button>
          </div>
        </div>
      )}

      <div
        style={{
          borderRadius: 16,
          padding: "16px 18px",
          marginBottom: 6,
          background: "linear-gradient(120deg, rgba(243,113,33,0.16), rgba(243,113,33,0.03))",
          border: "1px solid rgba(243,113,33,0.25)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <span className="flame-anim" style={{ fontSize: 30 }}>🔥</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: "'Archivo Black', sans-serif", fontSize: 22, color: "var(--text)", lineHeight: 1 }}>
              {streak} {streak > 1 ? "jours" : "jour"}
            </div>
            <div style={{ fontFamily: "Inter", fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>
              de série — valide ta séance pour la garder vivante
            </div>
          </div>
          <button
            onClick={() => setShowCalendar((s) => !s)}
            style={{ border: "none", background: "var(--surface-raised)", borderRadius: 10, width: 36, height: 36, cursor: "pointer", fontSize: 16 }}
            aria-label="Voir le calendrier"
          >
            📅
          </button>
        </div>
        {missedDay && (
          <FreezePrompt
            iso={missedDay}
            left={freezesLeftFor(missedDay)}
            onFreeze={() => onToggleFreeze(missedDay)}
            onOpenCalendar={() => setShowCalendar(true)}
          />
        )}
        {showCalendar && (
          <div style={{ marginTop: 14 }}>
            <StreakCalendar
              countedDays={countedDays}
              frozenDays={frozenDays}
              program={program}
              freezesLeftFor={freezesLeftFor}
              onToggleFreeze={onToggleFreeze}
            />
          </div>
        )}
      </div>

      <button
        onClick={toggleReminders}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          border: "none",
          borderRadius: 12,
          padding: "10px 14px",
          marginBottom: 6,
          background: "var(--surface)",
          cursor: "pointer",
        }}
      >
        <span style={{ fontFamily: "Inter", fontSize: 12.5, color: "var(--text)", display: "flex", alignItems: "center", gap: 8 }}>
          🔔 Rappels les jours de séance
        </span>
        <span
          style={{
            width: 38,
            height: 22,
            borderRadius: 12,
            background: remindersEnabled ? "var(--accent)" : "var(--surface-raised)",
            position: "relative",
            transition: "background 0.2s ease",
          }}
        >
          <span
            style={{
              position: "absolute",
              top: 2,
              left: remindersEnabled ? 18 : 2,
              width: 18,
              height: 18,
              borderRadius: "50%",
              background: remindersEnabled ? "#12161A" : "var(--text-muted)",
              transition: "left 0.2s ease",
            }}
          />
        </span>
      </button>

      {WEEKDAYS.map((day, i) => {
        const block = program.find((b) => b.weekday === day);
        const isToday = day === today;
        return (
          <button
            key={day}
            onClick={() => onOpenDay(day)}
            style={{
              textAlign: "left",
              border: isToday ? "1px solid var(--accent)" : "1px solid transparent",
              borderRadius: 12,
              padding: "14px 16px",
              background: "var(--surface)",
              cursor: "pointer",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              animation: `fadeInUp 0.3s ease ${i * 0.05}s both`,
            }}
          >
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 15, color: "var(--text)" }}>{day}</span>
                {isToday && (
                  <span style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 9.5, color: "#1A2127", background: "var(--accent)", borderRadius: 5, padding: "2px 6px", fontWeight: 700 }}>
                    AUJOURD'HUI
                  </span>
                )}
              </div>
              <div style={{ fontFamily: "Inter", fontSize: 12, color: "var(--text-muted)", marginTop: 3 }}>
                {block ? block.group : "Repos"}
              </div>
            </div>
            {block ? (
              <MachineThumb group={block.group} size={38} />
            ) : (
              <div style={{ width: 38, height: 38, borderRadius: 10, background: "var(--surface-raised)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ fontSize: 16 }}>💤</span>
              </div>
            )}
          </button>
        );
      })}

      <button
        onClick={onOpenAdmin}
        style={{ border: "none", background: "none", color: "var(--text-muted)", fontFamily: "Inter", fontSize: 10.5, marginTop: 10, cursor: "pointer", opacity: 0.6, alignSelf: "center" }}
      >
        ⚙️ Espace coach
      </button>
    </div>
  );
}

// Icône flocon (gel de la flamme), même trait que les autres pictos.
function SnowflakeIcon({ size = 14, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="12" y1="2" x2="12" y2="22" />
      <line x1="3.3" y1="7" x2="20.7" y2="17" />
      <line x1="3.3" y1="17" x2="20.7" y2="7" />
      <polyline points="9.5 4 12 6.5 14.5 4" />
      <polyline points="9.5 20 12 17.5 14.5 20" />
    </svg>
  );
}

const ICE = "#7CC4F2";

function formatDayFR(iso) {
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

// Bandeau "tu as oublié de valider ?" : propose de geler le jour manqué.
function FreezePrompt({ iso, left, onFreeze, onOpenCalendar }) {
  return (
    <div
      style={{
        marginTop: 12,
        borderRadius: 12,
        padding: "10px 12px",
        background: "rgba(124,196,242,0.08)",
        border: "1px solid rgba(124,196,242,0.35)",
        display: "flex",
        alignItems: "center",
        gap: 10,
        flexWrap: "wrap",
      }}
    >
      <span style={{ color: ICE, display: "flex" }}><SnowflakeIcon size={18} /></span>
      <div style={{ flex: "1 1 160px", minWidth: 0 }}>
        <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 12.5, color: "var(--text)" }}>
          Séance du {formatDayFR(iso)} non validée
        </div>
        <div style={{ fontFamily: "Inter", fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
          Tu l'as faite mais oublié de valider ? Gèle ce jour pour garder ta flamme.
        </div>
      </div>
      {left > 0 ? (
        <button
          onClick={onFreeze}
          style={{ border: "none", borderRadius: 9, padding: "8px 12px", background: ICE, color: "#0E1A22", fontFamily: "Inter", fontWeight: 700, fontSize: 12, cursor: "pointer", whiteSpace: "nowrap" }}
        >
          Geler ({left} restant{left > 1 ? "s" : ""})
        </button>
      ) : (
        <button
          onClick={onOpenCalendar}
          style={{ border: "1px solid var(--surface-raised)", borderRadius: 9, padding: "8px 12px", background: "none", color: "var(--text-muted)", fontFamily: "Inter", fontSize: 11.5, cursor: "pointer", whiteSpace: "nowrap" }}
        >
          Plus de gel ce mois-ci
        </button>
      )}
    </div>
  );
}

// Calendrier mensuel : jours comptés en orange (séance validée ou séries
// cochées), jours gelés en bleu glace. Toucher un jour de séance manqué le
// gèle (2 par mois) ; toucher un jour gelé le dégèle.
function StreakCalendar({ countedDays, frozenDays, program, freezesLeftFor, onToggleFreeze }) {
  const [monthOffset, setMonthOffset] = useState(0);
  const base = new Date();
  base.setDate(1);
  base.setMonth(base.getMonth() + monthOffset);
  const year = base.getFullYear();
  const month = base.getMonth();
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // lundi = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = base.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const todayIso = todayISO();
  const monthIso = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const left = freezesLeftFor(monthIso);
  const trainingWeekdays = new Set(program.map((b) => b.weekday));
  // Les séances "manquées" ne comptent qu'à partir de la première séance
  // faite dans l'appli (avant, l'appli n'était pas encore utilisée).
  const firstIso = [...countedDays, ...frozenDays].sort()[0] || null;

  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <button onClick={() => setMonthOffset((m) => m - 1)} aria-label="Mois précédent" style={{ border: "none", background: "none", color: "var(--text-muted)", fontSize: 16, cursor: "pointer" }}>‹</button>
        <span style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 12.5, color: "var(--text)", textTransform: "capitalize" }}>{monthLabel}</span>
        <button onClick={() => setMonthOffset((m) => Math.min(0, m + 1))} aria-label="Mois suivant" style={{ border: "none", background: "none", color: "var(--text-muted)", fontSize: 16, cursor: "pointer", opacity: monthOffset === 0 ? 0.3 : 1 }} disabled={monthOffset === 0}>›</button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: 4 }}>
        {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
          <div key={i} style={{ textAlign: "center", fontFamily: "Inter", fontSize: 9.5, color: "var(--text-muted)" }}>{d}</div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
        {cells.map((d, i) => {
          if (d === null) return <div key={i} />;
          const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
          const frozen = frozenDays.includes(iso);
          const done = !frozen && countedDays.includes(iso);
          const isToday = iso === todayIso;
          const weekday = WEEKDAYS[(new Date(year, month, d).getDay() + 6) % 7];
          const missed = !frozen && !done && !!firstIso && iso > firstIso && iso < todayIso && trainingWeekdays.has(weekday);
          const canFreeze = missed && left > 0;
          const clickable = frozen || canFreeze;
          return (
            <button
              key={i}
              onClick={clickable ? () => onToggleFreeze(iso) : undefined}
              disabled={!clickable}
              aria-label={frozen ? `Dégeler le ${d}` : canFreeze ? `Geler le ${d}` : `${d}`}
              style={{
                aspectRatio: "1",
                borderRadius: 7,
                padding: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: "'Roboto Mono', monospace",
                fontSize: 10,
                fontWeight: done || frozen ? 700 : 500,
                background: frozen ? "rgba(124,196,242,0.22)" : done ? "var(--accent)" : "var(--surface-raised)",
                color: frozen ? ICE : done ? "#12161A" : "var(--text-muted)",
                border: isToday ? "1px solid var(--text)" : missed ? "1px dashed rgba(124,196,242,0.55)" : "1px solid transparent",
                cursor: clickable ? "pointer" : "default",
                opacity: 1,
              }}
            >
              {frozen ? <SnowflakeIcon size={12} color={ICE} /> : d}
            </button>
          );
        })}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px", marginTop: 10, fontFamily: "Inter", fontSize: 10.5, color: "var(--text-muted)" }}>
        <span style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 9, height: 9, borderRadius: 3, background: "var(--accent)" }} />Séance faite</span>
        <span style={{ display: "flex", alignItems: "center", gap: 5 }}><SnowflakeIcon size={11} color={ICE} />Jour gelé</span>
        <span style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 9, height: 9, borderRadius: 3, border: "1px dashed rgba(124,196,242,0.7)" }} />Séance manquée</span>
      </div>
      <div style={{ marginTop: 8, fontFamily: "Inter", fontSize: 11, color: "var(--text-muted)", lineHeight: 1.45 }}>
        <span style={{ color: ICE, fontWeight: 700 }}>{left}/{FREEZES_PER_MONTH} gel{FREEZES_PER_MONTH > 1 ? "s" : ""}</span> restant{left > 1 ? "s" : ""} en {base.toLocaleDateString("fr-FR", { month: "long" })}. Touche une séance manquée pour la geler, ou un jour gelé pour annuler.
      </div>
    </div>
  );
}

// ---------- Tableau des séries d'un exercice ----------
// Une ligne par série : n° | reps | kg | coche. Les cases sont vides, on y
// tape soi-même les reps et la charge.
function SeriesTable({ ex, rows, last, onChange }) {
  const timed = isTimedExercise(ex);

  // Exercice "simple" (muscle-up) : juste un bouton Valider, sans tableau.
  if (ex.simple) {
    const done = !!(rows[0] || {}).done;
    return (
      <button
        onClick={() => {
          if (!done) { try { if (navigator.vibrate) navigator.vibrate(15); } catch (e) {} }
          onChange(0, { done: !done });
        }}
        aria-label={done ? `Annuler ${ex.name}` : `Valider ${ex.name}`}
        style={{
          width: "100%",
          marginTop: 10,
          height: 36,
          border: done ? "none" : "1.5px solid var(--accent)",
          borderRadius: 9,
          background: done ? "var(--success)" : "transparent",
          color: done ? "#12161A" : "var(--accent)",
          fontFamily: "Inter",
          fontWeight: 700,
          fontSize: 13,
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
        }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="4 12.5 9.5 18 20 6.5" />
        </svg>
        {done ? "Fait" : "Valider"}
      </button>
    );
  }
  // Colonne "séance dernière" : ce que tu as fait la dernière fois, série par
  // série (lecture seule), à côté des cases à remplir.
  const showLast = !!(last && last.rows.some(rowHasData));
  const lastCol = showLast ? " minmax(58px, 0.9fr)" : "";
  const cols = timed ? `40px${lastCol} 1fr 30px` : `40px${lastCol} 1fr 1fr 30px`;

  // Cases vides : c'est à toi de taper les reps et les kg. Cocher une série
  // ne remplit rien automatiquement.
  const toggle = (i) => {
    const row = rows[i] || {};
    if (!row.done) {
      try { if (navigator.vibrate) navigator.vibrate(15); } catch (e) {}
    }
    onChange(i, { done: !row.done });
  };

  const headStyle = { fontFamily: "Inter", fontSize: 9.5, fontWeight: 700, letterSpacing: "0.5px", color: "var(--text-muted)", textTransform: "uppercase", textAlign: "center" };
  const cellInput = {
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    height: 30,
    border: "1px solid transparent",
    background: "var(--surface-raised)",
    color: "var(--text)",
    borderRadius: 7,
    padding: "0 6px",
    fontFamily: "'Roboto Mono', monospace",
    fontSize: 13,
    fontWeight: 700,
    outline: "none",
    textAlign: "center",
  };

  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ display: "grid", gridTemplateColumns: cols, gap: 6, marginBottom: 4 }}>
        <div style={headStyle}>Série</div>
        {showLast && <div style={{ ...headStyle, color: "var(--accent)", opacity: 0.85 }}>{shortDateFR(last.date)}</div>}
        <div style={headStyle}>{timed ? "Durée" : "Reps"}</div>
        {!timed && <div style={headStyle}>Kg</div>}
        <div />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {Array.from({ length: ex.sets }).map((_, i) => {
          const row = rows[i] || {};
          const done = !!row.done;
          const inputStyle = {
            ...cellInput,
            background: done ? "rgba(74,222,148,0.10)" : "var(--surface-raised)",
            color: done ? "var(--success)" : "var(--text)",
          };
          return (
            <div key={i} style={{ display: "grid", gridTemplateColumns: cols, gap: 6, alignItems: "center" }}>
              <div style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 11.5, fontWeight: 700, color: done ? "var(--success)" : "var(--text-muted)", textAlign: "center" }}>
                {i + 1}/{ex.sets}
              </div>
              {showLast && (
                <div
                  title="Séance dernière"
                  style={{
                    fontFamily: "'Roboto Mono', monospace",
                    fontSize: 11,
                    fontWeight: 600,
                    color: "var(--text-muted)",
                    textAlign: "center",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    minWidth: 0,
                  }}
                >
                  {last.rows[i] && rowHasData(last.rows[i]) ? formatSetRow(last.rows[i]) : "—"}
                </div>
              )}
              <input
                type="text"
                inputMode={timed ? "text" : "numeric"}
                value={row.reps || ""}
                placeholder=""
                onChange={(e) => onChange(i, { reps: e.target.value.slice(0, 12) })}
                onFocus={(e) => e.target.select()}
                aria-label={`Série ${i + 1} : ${timed ? "durée" : "répétitions"}`}
                style={inputStyle}
              />
              {!timed && (
                <input
                  type="text"
                  inputMode="decimal"
                  value={row.kg || ""}
                  placeholder=""
                  onChange={(e) => onChange(i, { kg: e.target.value.replace(/[^0-9.,]/g, "").slice(0, 6) })}
                  onFocus={(e) => e.target.select()}
                  aria-label={`Série ${i + 1} : charge en kg`}
                  style={inputStyle}
                />
              )}
              <button
                onClick={() => toggle(i)}
                aria-label={done ? `Annuler la série ${i + 1}` : `Valider la série ${i + 1}`}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  border: done ? "none" : "1.5px solid var(--accent)",
                  background: done ? "var(--success)" : "transparent",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={done ? "#12161A" : "var(--accent)"} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: done ? 1 : 0.55 }}>
                  <polyline points="4 12.5 9.5 18 20 6.5" />
                </svg>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function JourView({ weekday, isToday, block, progress, bumpSet, resetSet, clearDay, onCreer, weights, setWeight, weightLogs, logEvolution, validateSession, validatedToday, initialDetail, onDetailOpened, noteValue, setNoteForToday, seriesLogs, updateSeriesRow, toggleSuperset, scrollToEx, onScrolledToEx, swap, program, onSwapSession, onRevertSession, onSwapExercise, onRevertExercise }) {
  const [detailFor, setDetailFor] = useState(null);
  const [sessionSheet, setSessionSheet] = useState(false);
  const [exSheet, setExSheet] = useState(null);

  // Retour après le repos : on se replace sur l'exercice en cours.
  useEffect(() => {
    if (!scrollToEx) return undefined;
    const t = setTimeout(() => {
      const el = document.querySelector(`[data-ex-id="${scrollToEx}"]`);
      if (el) {
        try {
          el.scrollIntoView({ block: "center", behavior: "auto" });
        } catch (e) {
          el.scrollIntoView();
        }
      }
      if (onScrolledToEx) onScrolledToEx();
    }, 60);
    return () => clearTimeout(t);
  }, [scrollToEx]);
  const [noteDraft, setNoteDraft] = useState(noteValue || "");

  useEffect(() => {
    setNoteDraft(noteValue || "");
  }, [noteValue, weekday]);

  useEffect(() => {
    if (initialDetail) {
      setDetailFor(initialDetail);
      if (onDetailOpened) onDetailOpened();
    }
  }, [initialDetail]);

  if (!block) {
    const quotes = [
      "Un jour de repos, c'est un jour où les muscles se construisent.",
      "Récupère bien — la prochaine séance n'en sera que meilleure.",
      "Le repos fait partie de l'entraînement, pas une pause dedans.",
      "Hydrate-toi, étire-toi, reviens plus fort.",
    ];
    const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
    const quote = quotes[dayOfYear % quotes.length];
    return (
      <div>
        <div style={{ fontFamily: "'Archivo Black', sans-serif", fontSize: 22, color: "var(--text)", marginBottom: 2 }}>{weekday}</div>
        {isToday && <div style={{ fontFamily: "Inter", fontSize: 12, color: "var(--accent)", fontWeight: 700, marginBottom: 10 }}>AUJOURD'HUI</div>}
        <div className="ring-pop" style={{ background: "var(--surface)", borderRadius: 12, padding: "30px 18px", textAlign: "center", color: "var(--text-muted)", fontFamily: "Inter", fontSize: 13.5, marginTop: 10 }}>
          <div style={{ fontSize: 30, marginBottom: 8 }}>😴</div>
          Jour de repos — aucune séance programmée.
          <div style={{ marginTop: 10, fontSize: 12, fontStyle: "italic", color: "var(--text-muted)" }}>"{quote}"</div>
        </div>
        {onSwapSession && (
          <button
            onClick={() => setSessionSheet(true)}
            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", height: 46, marginTop: 12, border: "1.5px solid var(--accent)", borderRadius: 12, background: "transparent", color: "var(--accent)", fontFamily: "Inter", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}
          >
            <SwapIcon size={15} />
            Faire une séance {swap ? (swap.when === "aujourd'hui" ? "aujourd'hui" : `ce ${swap.when}`) : ""}
          </button>
        )}
        <button onClick={onCreer} style={createBtnStyle}>+ Créer une séance pour {weekday}</button>
        {sessionSheet && (
          <SessionSwapSheet
            weekday={weekday}
            when={swap ? swap.when : "aujourd'hui"}
            plannedGroup="Repos"
            currentId={null}
            program={program}
            onPick={(id) => { onSwapSession(id); setSessionSheet(false); }}
            onClose={() => setSessionSheet(false)}
          />
        )}
      </div>
    );
  }

  const detailExercise = detailFor ? block.exercises.find((e) => e.id === detailFor) : null;
  const totalSets = block.exercises.reduce((s, ex) => s + ex.sets, 0);
  const doneSets = block.exercises.reduce((s, ex) => s + Math.min(progress[`${todayISO()}:${ex.id}`] || 0, ex.sets), 0);
  const sessionPct = totalSets > 0 ? Math.round((doneSets / totalSets) * 100) : 0;
  const allDone = totalSets > 0 && doneSets >= totalSets;

  const todaySeries = (seriesLogs || {})[todayISO()] || {};

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <MachineThumb group={block.group} size={48} />
          <div>
            <div style={{ fontFamily: "'Archivo Black', sans-serif", fontSize: 20, color: "var(--text)" }}>{weekday}</div>
            <div style={{ fontFamily: "Inter", fontSize: 13, color: "var(--accent)", fontWeight: 600 }}>{block.group}</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={onCreer} style={{ border: "none", background: "none", color: "var(--text-muted)", fontFamily: "Inter", fontSize: 11, cursor: "pointer", textDecoration: "underline" }}>
            Modifier
          </button>
          <button onClick={() => clearDay(weekday)} style={{ border: "none", background: "none", color: "var(--text-muted)", fontFamily: "Inter", fontSize: 11, cursor: "pointer", textDecoration: "underline" }}>
            Supprimer
          </button>
        </div>
      </div>

      {swap && swap.fromGroup && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, background: "rgba(243,113,33,0.1)", border: "1px solid rgba(243,113,33,0.4)", borderRadius: 12, padding: "10px 12px", marginBottom: 10 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 13, color: "var(--text)" }}>Séance changée pour {swap.when}</div>
            <div style={{ fontFamily: "Inter", fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>
              {block.group} au lieu {swap.fromGroup === "Repos" ? "du repos" : `de ${swap.fromGroup}`}. La semaine suivante : {swap.fromGroup === "Repos" ? "repos" : swap.fromGroup}.
            </div>
          </div>
          <button onClick={onRevertSession} style={{ border: "none", background: "var(--accent)", color: "#12161A", borderRadius: 9, padding: "8px 11px", fontFamily: "Inter", fontWeight: 700, fontSize: 12, cursor: "pointer", flexShrink: 0 }}>
            {swap.fromGroup === "Repos" ? "Revenir au repos" : `Revenir à ${swap.fromGroup}`}
          </button>
        </div>
      )}
      {onSwapSession && (
        <button
          onClick={() => setSessionSheet(true)}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", height: 44, marginBottom: 14, border: "1.5px solid var(--accent)", borderRadius: 12, background: "transparent", color: "var(--accent)", fontFamily: "Inter", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}
        >
          <SwapIcon size={15} />
          {swap && swap.fromGroup ? "Choisir une autre séance" : "Changer de séance"}
        </button>
      )}

      <div style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
          <span style={{ fontFamily: "Inter", fontSize: 11, color: "var(--text-muted)" }}>{allDone ? "Séance terminée 💪" : "Progression de la séance"}</span>
          <span style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 11, color: "var(--accent)", fontWeight: 700 }}>{doneSets}/{totalSets} séries</span>
        </div>
        <div style={{ height: 8, borderRadius: 4, background: "var(--surface-raised)", overflow: "hidden" }}>
          <div
            style={{
              height: "100%",
              width: `${sessionPct}%`,
              borderRadius: 4,
              background: "linear-gradient(90deg, var(--accent-dark), var(--accent))",
              transition: "width 0.4s ease",
            }}
          />
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {block.exercises.map((ex, idx) => {
          const key = `${todayISO()}:${ex.id}`;
          const done = progress[key] || 0;
          const complete = done >= ex.sets;
          const next = block.exercises[idx + 1];
          const prev = block.exercises[idx - 1];
          const { withNext: supersetWithNext, withPrev: supersetWithPrev } = supersetLinks(block.exercises, idx);
          const inSuperset = supersetWithNext || supersetWithPrev;
          return (
            <div key={ex.id} data-ex-id={ex.id} style={{ scrollMarginTop: 20, scrollMarginBottom: 90 }}>
              {supersetWithPrev && (
                <div style={{ display: "flex", alignItems: "center", gap: 6, paddingLeft: 20, margin: "-2px 0 2px" }}>
                  <div style={{ width: 2, height: 14, background: "var(--superset)", borderRadius: 1 }} />
                  <span style={{ fontFamily: "Inter", fontSize: 10, fontWeight: 700, color: "var(--superset)", textTransform: "uppercase", letterSpacing: "0.4px" }}>
                    Superset — enchaîne sans repos
                  </span>
                </div>
              )}
              <div
                style={{
                  background: "var(--surface)",
                  borderRadius: 12,
                  padding: "14px",
                  border: complete ? "1px solid var(--success)" : inSuperset ? "1px solid rgba(229,72,77,0.45)" : "1px solid transparent",
                  borderLeft: inSuperset ? "3px solid var(--superset)" : undefined,
                  transition: "border 0.2s ease",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                  <button
                    onClick={() => setDetailFor(ex.id)}
                    style={{ display: "flex", gap: 12, alignItems: "flex-start", border: "none", background: "none", padding: 0, cursor: "pointer", textAlign: "left" }}
                  >
                    <MachineThumb group={block.group} name={ex.name} size={44} />
                    <div>
                      <div style={{ fontFamily: "Inter", fontWeight: 600, fontSize: 14.5, color: complete ? "var(--success)" : "var(--text)" }}>{ex.name}</div>
                      <div style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>{ex.simple ? ex.reps : `${ex.sets} séries × ${ex.reps}`}</div>
                    </div>
                  </button>
                  <div style={{ display: "flex", gap: 6, flexShrink: 0, alignItems: "center" }}>
                    {(inSuperset || (next && !next.simple)) && !ex.simple && toggleSuperset && (
                      <button
                        onClick={() => toggleSuperset(weekday, ex.id)}
                        aria-pressed={inSuperset}
                        title={inSuperset ? "Retirer du superset" : `Superset avec « ${next ? next.name : ""} »`}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                          border: inSuperset ? "1px solid var(--superset)" : "1px solid var(--surface-raised)",
                          background: inSuperset ? "var(--superset)" : "transparent",
                          color: inSuperset ? "#FFFFFF" : "var(--text-muted)",
                          borderRadius: 7,
                          padding: "4px 7px",
                          fontFamily: "Inter",
                          fontWeight: 700,
                          fontSize: 10.5,
                          cursor: "pointer",
                        }}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
                          <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
                        </svg>
                        Superset
                      </button>
                    )}
                    <span style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 11, fontWeight: 700, color: complete ? "var(--success)" : "var(--accent)" }}>
                      {Math.min(done, ex.sets)}/{ex.sets}
                    </span>
                    {(done > 0 || (todaySeries[ex.id] || []).some((r) => r.reps || r.kg)) && (
                      <button onClick={() => resetSet(ex.id)} style={{ ...smallBtnStyle, padding: "5px 9px" }} aria-label="Effacer les séries du jour" title="Effacer les séries du jour">↺</button>
                    )}
                  </div>
                </div>
                <SeriesTable
                  ex={ex}
                  rows={todaySeries[ex.id] || []}
                  last={pastSessionsFor(seriesLogs, ex.id)[0] || null}
                  onChange={(i, patch) => updateSeriesRow(ex, weekday, i, patch, block)}
                />
                {ex.note && (
                  <div style={{ marginTop: 8, marginLeft: 56, fontFamily: "Inter", fontSize: 11, color: "var(--text-muted)", fontStyle: "italic", lineHeight: 1.4 }}>
                    💬 {ex.note}{supersetWithNext ? " · Sans repos : enchaîne avec l'exercice suivant" : supersetWithPrev ? ` · Repos ${SUPERSET_REST} après le superset` : ex.rest && ex.rest !== "—" ? ` · Repos ${ex.rest}` : ""}
                  </div>
                )}
                {ex.replaced && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, fontFamily: "Inter", fontSize: 11.5, color: "var(--accent)" }}>
                    <span style={{ flex: 1 }}>Remplace « {ex.replaced.name} » {swap ? (swap.when === "aujourd'hui" ? "aujourd'hui" : `ce ${swap.when}`) : ""}</span>
                    <button onClick={() => onRevertExercise(ex.replaced.id)} style={{ border: "none", background: "none", color: "var(--text-muted)", textDecoration: "underline", fontFamily: "Inter", fontSize: 11.5, cursor: "pointer", padding: "6px 0" }}>
                      Remettre
                    </button>
                  </div>
                )}
                {onSwapExercise && !ex.simple && (
                  <button
                    onClick={() => setExSheet(ex)}
                    style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 10, border: "1px solid var(--surface-raised)", background: "none", borderRadius: 9, padding: "7px 10px", fontFamily: "Inter", fontSize: 12, fontWeight: 700, color: "var(--text-muted)", cursor: "pointer", minHeight: 34 }}
                  >
                    <SwapIcon size={13} />
                    Changer l'exercice
                  </button>
                )}
              </div>
              {supersetWithNext && (
                <div style={{ height: 6, borderLeft: "2px dashed var(--superset)", marginLeft: 20, opacity: 0.6 }} />
              )}
              {supersetWithPrev && !supersetWithNext && (
                <div style={{ display: "flex", alignItems: "center", gap: 6, paddingLeft: 20, marginTop: 4 }}>
                  <span style={{ fontFamily: "Inter", fontSize: 10, fontWeight: 700, color: "var(--superset)", textTransform: "uppercase", letterSpacing: "0.4px" }}>
                    Fin du superset — {SUPERSET_REST} de repos
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div style={{ marginTop: 18 }}>
        <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 12, letterSpacing: "0.4px", color: "var(--text-muted)", marginBottom: 8, textTransform: "uppercase" }}>
          Comment tu t'es senti ?
        </div>
        <textarea
          value={noteDraft}
          onChange={(e) => setNoteDraft(e.target.value)}
          onBlur={() => setNoteForToday(noteDraft)}
          placeholder="Douleurs, forme du jour, ressenti sur les charges…"
          rows={3}
          style={{
            width: "100%",
            boxSizing: "border-box",
            border: "1px solid var(--surface-raised)",
            background: "var(--surface)",
            color: "var(--text)",
            borderRadius: 12,
            padding: "11px 13px",
            fontFamily: "Inter",
            fontSize: 13,
            outline: "none",
            resize: "vertical",
          }}
        />
      </div>

      {isToday && (
        <button
          onClick={validateSession}
          disabled={validatedToday}
          className={!validatedToday && allDone ? "pulse-glow" : ""}
          style={{
            width: "100%",
            marginTop: 14,
            border: "none",
            borderRadius: 14,
            padding: "15px 0",
            fontFamily: "Inter",
            fontWeight: 700,
            fontSize: 14.5,
            cursor: validatedToday ? "default" : "pointer",
            background: validatedToday ? "var(--surface-raised)" : "linear-gradient(120deg, var(--accent), var(--accent-dark))",
            color: validatedToday ? "var(--success)" : "#12161A",
            boxShadow: validatedToday ? "none" : "0 6px 18px rgba(243,113,33,0.25)",
          }}
        >
          {validatedToday ? "✅ Séance validée aujourd'hui" : allDone ? "🎉 Tout est fait — Valider la séance" : "✅ Valider la séance"}
        </button>
      )}

      {sessionSheet && (
        <SessionSwapSheet
          weekday={weekday}
          when={swap ? swap.when : "aujourd'hui"}
          plannedGroup={swap ? swap.plannedGroup : block.group}
          currentId={swap ? swap.sessionId : block.id}
          program={program}
          onPick={(id) => { onSwapSession(id); setSessionSheet(false); try { window.scrollTo(0, 0); } catch (e) {} }}
          onClose={() => setSessionSheet(false)}
        />
      )}
      {exSheet && (
        <ExerciseSwapSheet
          when={swap ? swap.when : "aujourd'hui"}
          current={exSheet}
          lastFor={(name) => {
            const pid = (() => {
              const key = name.toLowerCase().replace(/\s*\(.*\)/, "").trim();
              for (const b of program) {
                const f = b.exercises.find((e) => e.name.toLowerCase().replace(/\s*\(.*\)/, "").trim() === key);
                if (f) return f.id;
              }
              return libId(name);
            })();
            const last = pastSessionsFor(seriesLogs, pid, "9999").find((x) => x.rows.some((r) => r && r.done && r.kg));
            if (!last) return null;
            const rows = last.rows.filter((r) => r && r.done && r.kg);
            const top = rows.reduce((a, r) => (toNumber(r.kg) > toNumber(a.kg) ? r : a), rows[0]);
            return `${top.reps || "?"} × ${formatKgFR(top.kg)} kg`;
          }}
          onPick={(name) => {
            const origId = exSheet.replaced ? exSheet.replaced.id : exSheet.id;
            const origName = exSheet.replaced ? exSheet.replaced.name : exSheet.name;
            if (name.toLowerCase() === origName.toLowerCase()) onRevertExercise(origId);
            else onSwapExercise(origId, name);
            setExSheet(null);
          }}
          onClose={() => setExSheet(null)}
        />
      )}

      {detailExercise && (
        <ExerciseDetailModal
          exercise={detailExercise}
          group={block.group}
          weightValue={weights[detailExercise.id] || ""}
          setWeight={(v) => setWeight(detailExercise.id, v)}
          history={weightLogs[detailExercise.id] || []}
          logEvolution={(v) => logEvolution(detailExercise.id, v, detailExercise)}
          seriesLogs={seriesLogs}
          onClose={() => setDetailFor(null)}
        />
      )}
    </div>
  );
}

// Tapping an exercise opens this: two tabs, exactly what the user asked for —
// "Voir la machine" (a big look at the station to use) and "Écrire l'évolution"
// (log this week's weight + see the progression graph), Lyfta-style.
function ExerciseDetailModal({ exercise, group, weightValue, setWeight, history, logEvolution, onClose, seriesLogs }) {
  const [tab, setTab] = useState("machine");

  return (
    <div
      onClick={onClose}
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 20, padding: 20 }}
    >
      <div className="modal-pop" onClick={(e) => e.stopPropagation()} style={{ background: "var(--surface)", borderRadius: 18, padding: 20, width: "100%", maxWidth: 480, maxHeight: "85vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 16, color: "var(--text)" }}>{exercise.name}</div>
          <button onClick={onClose} style={{ border: "none", background: "none", color: "var(--text-muted)", fontSize: 18, cursor: "pointer" }}>✕</button>
        </div>

        <div style={{ display: "flex", background: "var(--surface-raised)", borderRadius: 12, padding: 4, gap: 4, marginBottom: 18 }}>
          <button
            onClick={() => setTab("machine")}
            style={{ flex: 1, border: "none", borderRadius: 9, padding: "9px 0", fontFamily: "Inter", fontWeight: 700, fontSize: 11.5, cursor: "pointer", background: tab === "machine" ? "var(--accent)" : "transparent", color: tab === "machine" ? "#12161A" : "var(--text-muted)" }}
          >
            🖼 Machine
          </button>
          <button
            onClick={() => setTab("muscles")}
            style={{ flex: 1, border: "none", borderRadius: 9, padding: "9px 0", fontFamily: "Inter", fontWeight: 700, fontSize: 11.5, cursor: "pointer", background: tab === "muscles" ? "var(--accent)" : "transparent", color: tab === "muscles" ? "#12161A" : "var(--text-muted)" }}
          >
            💪 Muscles
          </button>
          <button
            onClick={() => setTab("evolution")}
            style={{ flex: 1, border: "none", borderRadius: 9, padding: "9px 0", fontFamily: "Inter", fontWeight: 700, fontSize: 11.5, cursor: "pointer", background: tab === "evolution" ? "var(--accent)" : "transparent", color: tab === "evolution" ? "#12161A" : "var(--text-muted)" }}
          >
            📈 Évolution
          </button>
        </div>

        {tab === "machine" && <MachinePanel exercise={exercise} group={group} />}
        {tab === "muscles" && <MusclesWorkedPanel exercise={exercise} group={group} />}
        {tab === "evolution" && (
          <EvolutionPanel exercise={exercise} weightValue={weightValue} setWeight={setWeight} history={history} logEvolution={logEvolution} seriesLogs={seriesLogs} />
        )}
      </div>
    </div>
  );
}

const BACK_ZONES = new Set(["back", "triceps", "glutes", "hamstrings"]);

function MusclesWorkedPanel({ exercise, group }) {
  const zones = GROUP_TO_ZONE[group] || ["chest"];
  const defaultView = zones.some((z) => BACK_ZONES.has(z)) ? "back" : "front";
  const [view, setView] = useState(defaultView);
  const { primary, secondary } = getExerciseMuscles(exercise.name, group);

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
      <div className="track-bg" style={{ borderRadius: 16, padding: "14px 10px", display: "flex", flexDirection: "column", alignItems: "center", width: "100%" }}>
        <BodySilhouette highlightToday={new Set(zones)} highlightWeek={new Set()} width={130} view={view} />
        <FrontBackToggle view={view} setView={setView} />
      </div>

      {primary.length > 0 && (
        <div style={{ width: "100%" }}>
          <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 11.5, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: 8 }}>
            Muscle principal
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {primary.map((m) => (
              <span key={m} style={{ fontFamily: "Inter", fontSize: 12.5, fontWeight: 600, color: "#12161A", background: "var(--accent)", borderRadius: 20, padding: "6px 12px" }}>
                {m}
              </span>
            ))}
          </div>
        </div>
      )}

      {secondary.length > 0 && (
        <div style={{ width: "100%" }}>
          <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 11.5, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: 8 }}>
            Muscles secondaires
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {secondary.map((m) => (
              <span key={m} style={{ fontFamily: "Inter", fontSize: 12.5, fontWeight: 600, color: "var(--text)", background: "var(--surface-raised)", borderRadius: 20, padding: "6px 12px" }}>
                {m}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MachinePanel({ exercise, group }) {
  const style = GROUP_STYLE[group] || { tint: "var(--surface-raised)" };
  const icon = getExerciseIcon(exercise.name, group);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
      <div
        style={{
          width: "100%",
          aspectRatio: "1.15",
          borderRadius: 18,
          background: `radial-gradient(ellipse at 50% 30%, ${style.tint} 0%, #14171A 78%)`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Faint floor tile lines for a "gym floor" feel */}
        <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, opacity: 0.14 }}>
          <defs>
            <pattern id="floorTiles" width="26" height="26" patternUnits="userSpaceOnUse">
              <path d="M26 0 L0 0 0 26" fill="none" stroke="var(--text)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#floorTiles)" />
        </svg>
        <RealisticMachine icon={icon} size={148} />
      </div>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 14, color: "var(--text)" }}>{exercise.name}</div>
        <div style={{ fontFamily: "Inter", fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{group}</div>
        <div style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 12, color: "var(--accent)", marginTop: 8, fontWeight: 700 }}>{exercise.sets} séries × {exercise.reps}</div>
      </div>
    </div>
  );
}

// A shaded, multi-tone illustration for the "Voir la machine" screen — more
// detailed than the small list pictograms, so it actually reads as "here's
// the station" rather than a generic gym-chain icon.
function RealisticMachine({ icon, size = 140 }) {
  const common = { width: size, height: size, viewBox: "0 0 120 120" };
  // Palette monochrome inspirée des illustrations "flat" de matériel de
  // musculation : structure quasi-noire, éléments chromés en dégradé gris,
  // assise/poignées gris foncé, ombre au sol.
  const frame = "url(#frameGrad)";
  const chrome = "url(#chromeGrad)";
  const seat = "#1B1E22";
  const seatHi = "#2C3136";
  const black = "#111316";
  const plateEdge = "#26292D";
  const defs = (
    <defs>
      <linearGradient id="frameGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#3A3F45" />
        <stop offset="100%" stopColor="#16181B" />
      </linearGradient>
      <linearGradient id="chromeGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#E8EBEE" />
        <stop offset="45%" stopColor="#AFB6BC" />
        <stop offset="100%" stopColor="#686F76" />
      </linearGradient>
      <radialGradient id="plateGrad" cx="35%" cy="30%" r="75%">
        <stop offset="0%" stopColor="#4A5057" />
        <stop offset="70%" stopColor="#202327" />
        <stop offset="100%" stopColor="#0E1013" />
      </radialGradient>
    </defs>
  );
  const shadow = <ellipse cx="60" cy="108" rx="42" ry="6" fill="rgba(0,0,0,0.4)" />;

  switch (icon) {
    // Banc de développé couché avec barre + disques — comme un vrai banc de musculation
    case "bench_flat":
      return (
        <svg {...common}>
          {defs}
          {shadow}
          {/* pieds du support de barre */}
          <path d="M22 100 L30 46 L36 46 L30 100 Z" fill={frame} />
          <path d="M98 100 L90 46 L84 46 L90 100 Z" fill={frame} />
          <rect x="18" y="98" width="20" height="5" rx="1.5" fill={black} />
          <rect x="82" y="98" width="20" height="5" rx="1.5" fill={black} />
          {/* montants verticaux + support barre */}
          <rect x="27" y="30" width="7" height="20" rx="1.5" fill={frame} />
          <rect x="86" y="30" width="7" height="20" rx="1.5" fill={frame} />
          {/* barre + disques */}
          <rect x="20" y="30" width="80" height="4.5" rx="2" fill={chrome} />
          <circle cx="18" cy="32" r="15" fill="url(#plateGrad)" stroke={plateEdge} strokeWidth="1.5" />
          <circle cx="18" cy="32" r="5" fill="#0B0C0E" />
          <circle cx="102" cy="32" r="15" fill="url(#plateGrad)" stroke={plateEdge} strokeWidth="1.5" />
          <circle cx="102" cy="32" r="5" fill="#0B0C0E" />
          {/* banc incliné avec coussin */}
          <path d="M30 82 L82 68 L86 78 L34 92 Z" fill={seat} stroke={black} strokeWidth="1" />
          <path d="M32 84 L80 71" stroke={seatHi} strokeWidth="1.5" opacity="0.5" />
          <path d="M34 92 L28 108 L20 106 L28 88 Z" fill={frame} />
          <path d="M82 68 L92 62 L96 70 L86 78 Z" fill={frame} />
          <rect x="16" y="104" width="16" height="5" rx="1.5" fill={black} />
          <rect x="86" y="60" width="14" height="5" rx="1.5" fill={black} transform="rotate(-18 93 62)" />
        </svg>
      );

    // Banc réglable/inclinable seul, pliable — sans barre
    case "bench_incline":
      return (
        <svg {...common}>
          {defs}
          {shadow}
          <path d="M28 86 L84 62 L90 74 L34 98 Z" fill={seat} stroke={black} strokeWidth="1" />
          <path d="M30 88 L82 65" stroke={seatHi} strokeWidth="1.5" opacity="0.5" />
          <line x1="46" y1="80" x2="50" y2="92" stroke={black} strokeWidth="1" opacity="0.6" />
          <line x1="60" y1="74" x2="64" y2="86" stroke={black} strokeWidth="1" opacity="0.6" />
          <path d="M34 98 L26 108 L18 106 L26 90 Z" fill={frame} />
          <path d="M84 62 L96 52 L100 60 L90 74 Z" fill={frame} />
          <path d="M90 74 L96 90 L88 92 L82 78 Z" fill={frame} />
          <rect x="14" y="104" width="16" height="5" rx="1.5" fill={black} />
          <rect x="92" y="46" width="14" height="5" rx="1.5" fill={black} transform="rotate(-30 99 48)" />
          <rect x="82" y="88" width="14" height="5" rx="1.5" fill={black} transform="rotate(70 89 90)" />
        </svg>
      );

    // Pec-deck / butterfly
    case "pec_deck":
      return (
        <svg {...common}>
          {defs}
          {shadow}
          <path d="M50 30 L70 30 L72 90 L48 90 Z" fill={seat} />
          <rect x="52" y="34" width="16" height="26" rx="4" fill={seatHi} />
          <rect x="48" y="92" width="24" height="10" rx="2" fill={black} />
          <path d="M50 44 C28 44 18 56 14 74" stroke={frame} strokeWidth="9" fill="none" strokeLinecap="round" />
          <path d="M70 44 C92 44 102 56 106 74" stroke={frame} strokeWidth="9" fill="none" strokeLinecap="round" />
          <circle cx="14" cy="74" r="7" fill={seat} stroke={black} strokeWidth="1.5" />
          <circle cx="106" cy="74" r="7" fill={seat} stroke={black} strokeWidth="1.5" />
          <rect x="44" y="98" width="10" height="8" fill={frame} />
          <rect x="66" y="98" width="10" height="8" fill={frame} />
        </svg>
      );

    // Station de dips assistés
    case "assisted_dip":
      return (
        <svg {...common}>
          {defs}
          {shadow}
          <rect x="24" y="18" width="8" height="66" rx="2" fill={frame} />
          <rect x="88" y="18" width="8" height="66" rx="2" fill={frame} />
          <rect x="16" y="26" width="24" height="8" rx="3" fill={chrome} />
          <rect x="80" y="26" width="24" height="8" rx="3" fill={chrome} />
          <rect x="36" y="90" width="48" height="12" rx="4" fill={seat} />
          <rect x="54" y="80" width="12" height="12" fill={black} />
          <rect x="20" y="82" width="10" height="24" fill={frame} />
          <rect x="90" y="82" width="10" height="24" fill={frame} />
        </svg>
      );

    // Poulie haute (tirage vertical, extension triceps)
    case "cable_high":
      return (
        <svg {...common}>
          {defs}
          {shadow}
          <rect x="16" y="12" width="9" height="92" fill={frame} />
          <rect x="95" y="12" width="9" height="92" fill={frame} />
          <rect x="16" y="12" width="88" height="9" fill={frame} />
          <circle cx="60" cy="28" r="6" fill={black} stroke={chrome} strokeWidth="2.5" />
          <rect x="57" y="34" width="6" height="34" fill="#3A3F44" />
          <rect x="40" y="66" width="40" height="9" rx="3" fill={seat} />
          <path d="M40 70 L20 62" stroke="#3A3F44" strokeWidth="2.5" />
          <path d="M80 70 L100 62" stroke="#3A3F44" strokeWidth="2.5" />
          <rect x="44" y="94" width="32" height="12" rx="4" fill={frame} />
          <rect x="16" y="98" width="12" height="6" fill={black} />
          <rect x="92" y="98" width="12" height="6" fill={black} />
        </svg>
      );

    // Poulie basse (tirage horizontal, rowing)
    case "cable_low":
      return (
        <svg {...common}>
          {defs}
          {shadow}
          <rect x="30" y="88" width="52" height="10" rx="3" fill={frame} />
          <rect x="48" y="62" width="18" height="26" rx="5" fill={seat} />
          <circle cx="14" cy="72" r="7" fill={black} stroke={chrome} strokeWidth="2.5" />
          <path d="M21 72 L48 44" stroke="#3A3F44" strokeWidth="3.5" />
          <path d="M21 72 L48 56" stroke="#3A3F44" strokeWidth="3.5" />
          <rect x="44" y="38" width="24" height="9" rx="3" fill={chrome} />
          <rect x="20" y="98" width="12" height="6" fill={black} />
          <rect x="80" y="98" width="12" height="6" fill={black} />
        </svg>
      );

    // Rack à squat
    case "squat_rack":
      return (
        <svg {...common}>
          {defs}
          {shadow}
          <rect x="20" y="14" width="9" height="90" fill={frame} />
          <rect x="91" y="14" width="9" height="90" fill={frame} />
          <rect x="12" y="40" width="96" height="8" rx="3" fill={seat} />
          <circle cx="20" cy="44" r="13" fill="url(#plateGrad)" stroke={plateEdge} strokeWidth="1.5" />
          <circle cx="100" cy="44" r="13" fill="url(#plateGrad)" stroke={plateEdge} strokeWidth="1.5" />
          <circle cx="20" cy="44" r="4.5" fill={black} />
          <circle cx="100" cy="44" r="4.5" fill={black} />
          <rect x="16" y="100" width="16" height="6" fill={black} />
          <rect x="88" y="100" width="16" height="6" fill={black} />
        </svg>
      );

    // Presse à cuisses inclinée
    case "leg_press":
      return (
        <svg {...common}>
          {defs}
          {shadow}
          <path d="M14 98 L38 30 L104 48 L86 102 Z" fill={frame} stroke={black} strokeWidth="1" strokeLinejoin="round" />
          <path d="M20 92 L40 38 L98 52 L82 96 Z" fill="none" stroke={chrome} strokeWidth="1.5" opacity="0.5" />
          <rect x="46" y="36" width="40" height="11" rx="3" fill={seat} />
          <rect x="24" y="80" width="20" height="12" rx="2" fill={black} />
          <circle cx="98" cy="46" r="10" fill="url(#plateGrad)" stroke={plateEdge} strokeWidth="1.2" />
        </svg>
      );

    // Leg extension
    case "leg_extension":
      return (
        <svg {...common}>
          {defs}
          {shadow}
          <rect x="20" y="18" width="30" height="40" rx="5" fill={seat} />
          <rect x="30" y="58" width="12" height="22" fill={frame} />
          <rect x="22" y="80" width="58" height="9" rx="3" fill={frame} />
          <rect x="66" y="70" width="30" height="9" rx="3" fill={black} />
          <circle cx="102" cy="74" r="7" fill="url(#plateGrad)" stroke={plateEdge} strokeWidth="1.2" />
          <rect x="20" y="98" width="14" height="6" fill={black} />
          <rect x="72" y="98" width="14" height="6" fill={black} />
        </svg>
      );

    // Leg curl
    case "leg_curl":
      return (
        <svg {...common}>
          {defs}
          {shadow}
          <rect x="16" y="50" width="54" height="14" rx="5" fill={seat} />
          <rect x="70" y="52" width="24" height="10" rx="3" fill={frame} />
          <path d="M94 57 Q108 57 108 40" stroke={frame} strokeWidth="7" fill="none" strokeLinecap="round" />
          <circle cx="108" cy="32" r="7" fill="url(#plateGrad)" stroke={plateEdge} strokeWidth="1.2" />
          <rect x="24" y="72" width="34" height="9" rx="3" fill={frame} />
          <rect x="22" y="98" width="14" height="6" fill={black} />
        </svg>
      );

    // Mollets debout
    case "calf_raise":
      return (
        <svg {...common}>
          {defs}
          {shadow}
          <rect x="16" y="82" width="88" height="11" rx="3" fill={frame} />
          <rect x="36" y="22" width="16" height="56" rx="4" fill={seat} />
          <path d="M22 48 L36 30 L50 48" stroke={chrome} strokeWidth="4.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="70" y="18" width="9" height="66" fill={frame} />
          <rect x="66" y="14" width="18" height="8" rx="3" fill={seat} />
        </svg>
      );

    // Haltère
    case "dumbbell":
      return (
        <svg {...common}>
          {defs}
          {shadow}
          <rect x="34" y="52" width="52" height="12" rx="3" fill={black} />
          <rect x="10" y="34" width="22" height="48" rx="8" fill="url(#plateGrad)" stroke={plateEdge} strokeWidth="1.5" />
          <rect x="88" y="34" width="22" height="48" rx="8" fill="url(#plateGrad)" stroke={plateEdge} strokeWidth="1.5" />
          <rect x="14" y="40" width="14" height="8" rx="2" fill="#565C63" opacity="0.7" />
          <rect x="92" y="40" width="14" height="8" rx="2" fill="#565C63" opacity="0.7" />
        </svg>
      );

    // Tapis de course manuel (à défilement mécanique)
    case "treadmill":
      return (
        <svg {...common}>
          {defs}
          {shadow}
          <path d="M18 90 L92 72 L96 82 L22 100 Z" fill={frame} stroke={black} strokeWidth="1" />
          <path d="M22 92 L88 76" stroke={chrome} strokeWidth="1.5" opacity="0.4" />
          <rect x="14" y="96" width="14" height="6" rx="2" fill={black} />
          <path d="M78 70 L92 30" stroke={frame} strokeWidth="6" strokeLinecap="round" />
          <path d="M64 74 L76 36" stroke={frame} strokeWidth="6" strokeLinecap="round" />
          <path d="M88 32 Q94 26 100 30" stroke={chrome} strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M74 38 Q80 32 86 36" stroke={chrome} strokeWidth="5" fill="none" strokeLinecap="round" />
          <circle cx="92" cy="26" r="4" fill={seat} />
        </svg>
      );

    default:
      return <Pictogram icon={icon} size={size} />;
  }
}

function EvolutionPanel({ exercise, weightValue, setWeight, history, logEvolution, seriesLogs }) {
  const weeks = weeklySeries(history);
  const prevMax = history.length ? Math.max(...history.map((h) => h.weight)) : 0;
  const [justPR, setJustPR] = useState(false);
  // Séances réelles de cet exercice (aujourd'hui compris), avec leurs séries.
  const sessions = pastSessionsFor(seriesLogs, exercise.id, "9999");
  const load = exerciseLoadSeries(exercise.id, { [exercise.id]: history }, seriesLogs, isTimedExercise(exercise));
  const sum = summarize(load);
  const unit = load.mode === "kg" ? " kg" : " reps";

  const handleSave = () => {
    const w = Number(weightValue);
    if (!(w > 0)) return;
    if (w > prevMax) {
      setJustPR(true);
      setTimeout(() => setJustPR(false), 3200);
    }
    logEvolution(weightValue);
  };

  return (
    <div>
      {justPR && (
        <div
          className="modal-pop"
          style={{
            background: "linear-gradient(120deg, var(--accent), var(--accent-dark))",
            color: "#12161A",
            borderRadius: 12,
            padding: "12px 14px",
            fontFamily: "Inter",
            fontWeight: 700,
            fontSize: 13,
            marginBottom: 14,
            textAlign: "center",
          }}
        >
          🏆 Record battu !
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 18 }}>
        <input
          type="number"
          min={0}
          value={weightValue}
          onChange={(e) => setWeight(e.target.value)}
          placeholder="Poids"
          style={{ ...inputStyle, flex: 1 }}
        />
        <span style={{ fontFamily: "Inter", fontSize: 12.5, color: "var(--text-muted)" }}>kg</span>
        <button
          onClick={handleSave}
          disabled={!(Number(weightValue) > 0)}
          style={{ border: "none", borderRadius: 10, padding: "11px 16px", fontFamily: "Inter", fontWeight: 700, fontSize: 12.5, cursor: Number(weightValue) > 0 ? "pointer" : "default", background: Number(weightValue) > 0 ? "var(--accent)" : "var(--surface-raised)", color: Number(weightValue) > 0 ? "#12161A" : "var(--text-muted)" }}
        >
          Enregistrer
        </button>
      </div>

      {prevMax > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 14, fontFamily: "Inter", fontSize: 11.5, color: "var(--text-muted)" }}>
          🏆 Record actuel : <span style={{ color: "var(--accent)", fontWeight: 700 }}>{prevMax}kg</span>
        </div>
      )}

      {sum && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginBottom: 18 }}>
          {[["Dernière séance", formatKgFR(sum.now) + unit], ["Record", formatKgFR(sum.best) + unit], ["Depuis le début", (sum.now - sum.first > 0 ? "+" : "") + formatKgFR(Math.round((sum.now - sum.first) * 10) / 10) + unit]].map(([l, v]) => (
            <div key={l} style={{ background: "var(--surface-raised)", borderRadius: 10, padding: "10px 10px" }}>
              <div style={{ fontFamily: "Inter", fontSize: 10.5, color: "var(--text-muted)" }}>{l}</div>
              <div style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 15, fontWeight: 700, color: "var(--text)", whiteSpace: "nowrap" }}>{v}</div>
            </div>
          ))}
        </div>
      )}

      {sessions.length > 0 && (
        <div style={{ marginBottom: 18 }}>
          <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 12, letterSpacing: "0.4px", color: "var(--text-muted)", marginBottom: 8, textTransform: "uppercase" }}>
            Séances précédentes
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {sessions.slice(0, 8).map((sess) => (
              <div key={sess.date} style={{ display: "grid", gridTemplateColumns: "58px 1fr", gap: 8, alignItems: "baseline", background: "var(--surface-raised)", borderRadius: 8, padding: "7px 10px" }}>
                <span style={{ fontFamily: "Inter", fontSize: 11, fontWeight: 700, color: "var(--text-muted)" }}>{shortDateFR(sess.date)}</span>
                <span style={{ fontFamily: "'Roboto Mono', monospace", fontSize: 11.5, color: "var(--text)", minWidth: 0, overflowWrap: "anywhere" }}>
                  {sess.rows.filter(rowHasData).map(formatSetRow).join("  ·  ")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 12, letterSpacing: "0.4px", color: "var(--text-muted)", marginBottom: 10, textTransform: "uppercase" }}>
        {load.mode === "reps" ? "Reps par séance" : "Charge par séance"}
      </div>
      <div className="track-bg" style={{ borderRadius: 16, padding: "16px 14px 10px", position: "relative", overflow: "hidden" }}>
        <LoadChart points={load.points} unit={unit} />
      </div>
    </div>
  );
}

function ProgressionChart({ weeks }) {
  if (weeks.length === 0) {
    return <div style={{ fontFamily: "Inter", fontSize: 12, color: "var(--text-muted)" }}>Pas encore de données — enregistre un premier poids.</div>;
  }
  const W = 420;
  const H = 180;
  const padL = 34;
  const padR = 14;
  const padT = 14;
  const padB = 28;
  const values = weeks.map((h) => h.weight);
  const minW = Math.min(...values);
  const maxW = Math.max(...values);
  const range = maxW - minW || 1;
  const stepX = weeks.length > 1 ? (W - padL - padR) / (weeks.length - 1) : 0;

  const points = weeks.map((h, i) => {
    const x = weeks.length > 1 ? padL + i * stepX : (padL + (W - padR)) / 2;
    const y = padT + (H - padT - padB) * (1 - (h.weight - minW) / range);
    return { x, y, ...h };
  });
  const pathD = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H}>
        <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="var(--surface-raised)" strokeWidth="1" />
        <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="var(--surface-raised)" strokeWidth="1" />
        <text x={4} y={padT + 4} fontSize="9" fill="var(--text-muted)" fontFamily="Roboto Mono, monospace">{maxW}</text>
        <text x={4} y={H - padB} fontSize="9" fill="var(--text-muted)" fontFamily="Roboto Mono, monospace">{minW}</text>
        <path d={pathD} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="4" fill="var(--accent)" stroke="var(--surface)" strokeWidth="1.5" />
            <text x={p.x} y={H - padB + 14} fontSize="8.5" fill="var(--text-muted)" fontFamily="Inter" textAnchor="middle">
              {p.label}
            </text>
          </g>
        ))}
      </svg>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
        <span style={{ fontFamily: "Inter", fontSize: 10.5, color: "var(--text-muted)" }}>{weeks[0].label} · {weeks[0].weight}kg</span>
        <span style={{ fontFamily: "Inter", fontSize: 10.5, color: "var(--accent)", fontWeight: 700 }}>{weeks[weeks.length - 1].label} · {weeks[weeks.length - 1].weight}kg</span>
      </div>
    </div>
  );
}

function CreerView({ saveSession, defaultDay }) {
  const [weekday, setWeekday] = useState(defaultDay && WEEKDAYS.includes(defaultDay) ? defaultDay : WEEKDAYS[0]);
  const [activeGroup, setActiveGroup] = useState("Pecs & Triceps");
  const [picked, setPicked] = useState([]);
  const [customName, setCustomName] = useState("");

  const togglePick = (name) => {
    const exists = picked.find((p) => p.name === name);
    if (exists) setPicked(picked.filter((p) => p.name !== name));
    else setPicked([...picked, { name, sets: 3, reps: "12", superset: false }]);
  };

  const addCustom = () => {
    const name = customName.trim();
    if (!name || picked.find((p) => p.name === name)) return;
    setPicked([...picked, { name, sets: 3, reps: "12", superset: false }]);
    setCustomName("");
  };

  const updateField = (name, field, value) => setPicked(picked.map((p) => (p.name === name ? { ...p, [field]: value } : p)));
  const removePicked = (name) => setPicked(picked.filter((p) => p.name !== name));

  const canSave = picked.length > 0;
  const handleSave = () => {
    if (!canSave) return;
    let letterIndex = 0;
    const tags = new Array(picked.length).fill(null);
    picked.forEach((p, i) => {
      if (p.superset && i > 0) {
        if (!tags[i - 1]) {
          letterIndex++;
          tags[i - 1] = `S${letterIndex}`;
        }
        tags[i] = tags[i - 1];
      }
    });
    saveSession(
      weekday,
      activeGroup,
      picked.map((p, i) => ({ name: p.name, sets: Number(p.sets) || 1, reps: p.reps || "-", superset: tags[i] || undefined }))
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <StepLabel n={1} text="Choisis le jour" />
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {WEEKDAYS.map((d) => (
            <button key={d} onClick={() => setWeekday(d)} style={{ border: "none", borderRadius: 20, padding: "7px 12px", fontFamily: "Inter", fontSize: 12, fontWeight: 600, cursor: "pointer", background: weekday === d ? "var(--accent)" : "var(--surface)", color: weekday === d ? "#1A2127" : "var(--text-muted)" }}>
              {d}
            </button>
          ))}
        </div>
      </div>

      <div>
        <StepLabel n={2} text="Choisis le groupe musculaire" />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {Object.keys(GROUP_STYLE).map((group) => (
            <button
              key={group}
              onClick={() => { setActiveGroup(group); setPicked([]); }}
              style={{
                border: activeGroup === group ? "1px solid var(--accent)" : "1px solid var(--surface-raised)",
                borderRadius: 12,
                padding: "8px 10px",
                fontFamily: "Inter",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
                background: activeGroup === group ? "rgba(255,90,54,0.10)" : "var(--surface)",
                color: activeGroup === group ? "var(--accent)" : "var(--text)",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <MachineThumb group={group} size={22} />
              {group}
            </button>
          ))}
        </div>
      </div>

      <div>
        <StepLabel n={3} text="Choisis tes exercices" />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {EXERCISE_LIBRARY[activeGroup].map((name) => {
            const active = !!picked.find((p) => p.name === name);
            return (
              <button
                key={name}
                onClick={() => togglePick(name)}
                style={{
                  border: active ? "1px solid var(--accent)" : "1px solid var(--surface-raised)",
                  borderRadius: 12,
                  padding: 10,
                  fontFamily: "Inter",
                  cursor: "pointer",
                  background: active ? "rgba(255,90,54,0.10)" : "var(--surface)",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  textAlign: "left",
                }}
              >
                <MachineThumb group={activeGroup} name={name} size={38} />
                <span style={{ fontSize: 12.5, fontWeight: 500, color: active ? "var(--accent)" : "var(--text)", lineHeight: 1.25 }}>
                  {active ? "✓ " : ""}
                  {name}
                </span>
              </button>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <input value={customName} onChange={(e) => setCustomName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addCustom()} placeholder="Autre exercice…" style={{ ...inputStyle, flex: 1 }} />
          <button onClick={addCustom} style={{ ...smallBtnStyle, background: "var(--surface-raised)" }}>Ajouter</button>
        </div>
      </div>

      {picked.length > 0 && (
        <div>
          <StepLabel n={4} text="Règle séries & répétitions" />
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {picked.map((p, i) => (
              <div key={p.name}>
                <div style={{ background: "var(--surface)", borderRadius: 10, padding: "10px 12px", display: "flex", alignItems: "center", gap: 10 }}>
                  <MachineThumb group={activeGroup} name={p.name} size={30} />
                  <div style={{ flex: 1, fontFamily: "Inter", fontSize: 13, color: "var(--text)" }}>{p.name}</div>
                  <input type="number" min={1} value={p.sets} onChange={(e) => updateField(p.name, "sets", e.target.value)} style={{ ...miniInputStyle, width: 42 }} />
                  <span style={{ color: "var(--text-muted)", fontSize: 11, fontFamily: "Inter" }}>séries</span>
                  <input value={p.reps} onChange={(e) => updateField(p.name, "reps", e.target.value)} style={{ ...miniInputStyle, width: 52 }} />
                  <button onClick={() => removePicked(p.name)} style={{ border: "none", background: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 14 }} aria-label="Retirer">✕</button>
                </div>
                {i > 0 && (
                  <label style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4, marginLeft: 6, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={!!p.superset}
                      onChange={(e) => updateField(p.name, "superset", e.target.checked)}
                      style={{ accentColor: "var(--accent)" }}
                    />
                    <span style={{ fontFamily: "Inter", fontSize: 11, color: "var(--text-muted)" }}>
                      🔗 Enchaîner en superset avec "{picked[i - 1].name}" (sans repos)
                    </span>
                  </label>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <button onClick={handleSave} disabled={!canSave} style={{ border: "none", borderRadius: 12, padding: "13px 0", fontFamily: "Inter", fontWeight: 700, fontSize: 14, letterSpacing: "0.3px", cursor: canSave ? "pointer" : "default", background: canSave ? "var(--accent)" : "var(--surface)", color: canSave ? "#1A2127" : "var(--text-muted)" }}>
        Enregistrer la séance
      </button>
    </div>
  );
}

function StepLabel({ n, text }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
      <div style={{ width: 20, height: 20, borderRadius: "50%", background: "var(--accent)", color: "#1A2127", fontFamily: "'Roboto Mono', monospace", fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>{n}</div>
      <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 13.5, color: "var(--text)" }}>{text}</div>
    </div>
  );
}

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  border: "1px solid var(--surface-raised)",
  background: "var(--surface)",
  color: "var(--text)",
  borderRadius: 10,
  padding: "11px 13px",
  fontFamily: "Inter",
  fontSize: 13.5,
  outline: "none",
};

const miniInputStyle = {
  border: "1px solid var(--surface-raised)",
  background: "var(--surface-raised)",
  color: "var(--text)",
  borderRadius: 7,
  padding: "6px 8px",
  fontFamily: "'Roboto Mono', monospace",
  fontSize: 12,
  outline: "none",
  textAlign: "center",
};

const smallBtnStyle = {
  border: "none",
  borderRadius: 8,
  padding: "8px 12px",
  fontFamily: "Inter",
  fontSize: 12,
  background: "var(--surface-raised)",
  color: "var(--text)",
  cursor: "pointer",
};

const backBtnStyle = {
  border: "none",
  borderRadius: 8,
  padding: "8px 12px",
  fontFamily: "Inter",
  fontSize: 12,
  fontWeight: 600,
  background: "var(--surface)",
  color: "var(--text)",
  cursor: "pointer",
};

const createBtnStyle = {
  width: "100%",
  marginTop: 14,
  border: "1px dashed var(--surface-raised)",
  borderRadius: 12,
  padding: "13px 0",
  fontFamily: "Inter",
  fontWeight: 600,
  fontSize: 13,
  background: "transparent",
  color: "var(--text-muted)",
  cursor: "pointer",
};

const rootStyle = {
  "--bg": "#111417",
  "--surface": "#1C2024",
  "--surface-raised": "#262B30",
  "--accent": "#F37121",
  "--accent-dark": "#C2560F",
  "--success": "#4ADE94",
  "--superset": "#E5484D",
  "--text": "#F5F6F3",
  "--text-muted": "#8B9199",
  background: "var(--bg)",
  minHeight: "100%",
  width: "100%",
};
