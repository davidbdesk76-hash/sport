// ---------- Bibliothèque d'exercices (changer d'exercice / de séance) ----------

export const LIBRARY = {
  Biceps: ["Curl barre", "Curl haltères", "Curl pupitre", "Curl marteau", "Curl inversé (reverse curl)", "Curl incliné", "Curl à la poulie", "Curl concentré"],
  Triceps: ["Pushdown corde", "Extension triceps unilatérale poulie", "Extension au-dessus de la tête", "Barre au front", "Dips", "Kickback haltère", "Développé couché prise serrée"],
  Pecs: ["Développé couché barre", "Développé incliné haltères", "Chest press", "Pec fly", "Écarté à la poulie", "Dips", "Pompes"],
  Dos: ["Tractions", "Tirage vertical", "Rowing machine unilatéral", "Rowing bas machine", "Rowing haltère", "Tirage horizontal", "Pull-over à la poulie"],
  Épaules: ["Développé militaire", "Shoulder press machine", "Élévations latérales", "Oiseau", "Face pull"],
  Jambes: ["Squat barre", "Presse à cuisses inclinée", "Leg curl", "Leg extension", "Fentes", "Hip thrust", "Mollets debout"],
  Abdos: ["Crunch", "Relevés de genoux", "Planche", "Russian twist", "Roue abdominale"],
  Cardio: ["Tapis de course", "Vélo", "Rameur", "Vélo elliptique", "Stepper"],
};

// Séances "en plus", proposées en remplacement de la séance du jour.
export const EXTRA_SESSIONS = [
  {
    id: "extra-bras",
    group: "Full bras",
    names: ["Curl inversé (reverse curl)", "Curl pupitre", "Curl marteau", "Pushdown corde", "Extension triceps unilatérale poulie"],
  },
];

const strip = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe");
export const plainText = strip;

export function libId(name) {
  return "lib-" + strip(name).replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const BY_ID = {};
Object.values(LIBRARY).flat().forEach((n) => { BY_ID[libId(n)] = n; });
export const libNameOf = (id) => BY_ID[id] || null;

export function categoryOf(name) {
  const n = strip(name).replace(/\s*\(.*\)/, "");
  for (const [cat, list] of Object.entries(LIBRARY)) {
    if (list.some((x) => strip(x).replace(/\s*\(.*\)/, "") === n)) return cat;
  }
  if (/curl/.test(n)) return "Biceps";
  if (/triceps|pushdown|dips/.test(n)) return "Triceps";
  if (/pec|chest|couche|ecarte/.test(n)) return "Pecs";
  if (/traction|tirage|rowing/.test(n)) return "Dos";
  if (/epaule|militaire|laterale|shoulder/.test(n)) return "Épaules";
  if (/squat|presse|leg|fente|mollet|cuisse/.test(n)) return "Jambes";
  if (/tapis|velo|rameur|stepper|cardio/.test(n)) return "Cardio";
  if (/abdo|crunch|planche|gainage|twist|releve|hollow|dead bug|mountain/.test(n)) return "Abdos";
  return "Biceps";
}

export const EQUIPMENT_LABEL = { barre: "Barre", halteres: "Haltères", poulie: "Poulie", machine: "Machine", pdc: "Poids du corps", cardio: "Cardio" };

export function equipmentOf(name) {
  const n = strip(name);
  if (/tapis|velo|rameur|stepper|elliptique/.test(n)) return "cardio";
  if (/poulie|pushdown|face pull|tirage|pull-over/.test(n)) return "poulie";
  if (/machine|presse|chest press|shoulder press|pec fly|leg curl|leg extension|pupitre|mollets|rowing bas/.test(n)) return "machine";
  if (/haltere|marteau|incline|concentre|kickback|elevations|oiseau|fentes|dessus/.test(n)) return "halteres";
  if (/barre|squat|militaire|curl inverse|front|hip thrust|serree/.test(n)) return "barre";
  return "pdc";
}

// Réglages par défaut d'un exercice ajouté depuis la bibliothèque.
export function defaultsFor(name) {
  const cat = categoryOf(name);
  if (cat === "Cardio") return { sets: 1, reps: "20 min", rest: "—" };
  if (cat === "Abdos") return { sets: 3, reps: "15-20", rest: "30s" };
  return { sets: 4, reps: "8-12", rest: "1 min 30" };
}
