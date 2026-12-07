const bcrypt = require("bcryptjs");
const { PRIX_DEFAUT } = require("./utils/prixDefaut");
const { GRILLE, TYPES } = require("./utils/tarifsMarchandise");

// Base de données en mémoire (utilisée automatiquement si PostgreSQL n'est pas configuré ou joignable).
function createMockPool() {
  let seq = {
    zones: 1,
    gares: 1,
    tarifs: 1,
    users: 1,
    clients: 1,
    passagers: 1,
    types_marchandise: 1,
    tarifs_marchandise: 1,
    factures: 1,
    marchandises: 1,
  };

  const state = {
    zones: [],
    gares: [],
    tarifs: [],
    users: [],
    clients: [],
    passagers: [],
    types_marchandise: [],
    tarifs_marchandise: [],
    parametres_marchandise: [
      { cle: "piqure_taux", valeur: "0" },
      { cle: "piqure_montant", valeur: "0" },
    ],
    factures: [],
    marchandises: [],
  };

  // Données initiales (identiques à seed.js + db.js)
  for (const z of [
    { numero: 1, nom: "Zone 1" },
    { numero: 2, nom: "Zone 2" },
    { numero: 3, nom: "Zone 3" },
    { numero: 4, nom: "Zone 4" },
  ]) {
    state.zones.push({ id: seq.zones++, numero: z.numero, nom: z.nom, actif: true });
  }
  const zoneIdByNum = (num) => state.zones.find((z) => z.numero === Number(num))?.id ?? null;

  for (const g of [
    { nom: "Fianarantsoa", code: "FIA", zone: 1 },
    { nom: "Vohimasina", code: "VHM", zone: 1 },
    { nom: "Sahambavy", code: "SBV", zone: 1 },
    { nom: "Ampitambe", code: "APT", zone: 1 },
    { nom: "Ranomena", code: "RNM", zone: 1 },
    { nom: "Andrambovato", code: "ADV", zone: 1 },
    { nom: "Madiorano", code: "MDR", zone: 2 },
    { nom: "Tolongoina", code: "TLG", zone: 2 },
    { nom: "Amboanjombe", code: "ABJ", zone: 2 },
    { nom: "Manampatrana", code: "MPT", zone: 2 },
    { nom: "Ionilahy", code: "ION", zone: 2 },
    { nom: "Mahabako", code: "MBK", zone: 3 },
    { nom: "Fenomby", code: "FNB", zone: 3 },
  ]) {
    state.gares.push({
      id: seq.gares++,
      nom: g.nom,
      code: g.code,
      zone_id: zoneIdByNum(g.zone),
      actif: true,
    });
  }

  for (const [categorie, parZone] of Object.entries(PRIX_DEFAUT)) {
    for (const [numero, montant] of Object.entries(parZone)) {
      state.tarifs.push({
        id: seq.tarifs++,
        categorie,
        description: null,
        montant: Number(montant),
        zone_id: zoneIdByNum(numero),
        actif: true,
      });
    }
  }
  // 2ème classe par défaut (PRIX_DEFAUT["1ère classe"] - 5000)
  for (const [numero, montant] of Object.entries(PRIX_DEFAUT["1ère classe"])) {
    state.tarifs.push({
      id: seq.tarifs++,
      categorie: "2ème classe",
      description: null,
      montant: Math.max(Number(montant) - 5000, 0),
      zone_id: zoneIdByNum(numero),
      actif: true,
    });
  }

  for (const t of TYPES) {
    state.types_marchandise.push({ id: seq.types_marchandise++, nom: t.nom, actif: true, tva_taux: 20 });
  }
  for (const [zone, parType] of Object.entries(GRILLE)) {
    for (const [type, tarif_kg] of Object.entries(parType)) {
      state.tarifs_marchandise.push({
        id: seq.tarifs_marchandise++,
        type,
        zone: Number(zone),
        tarif_kg: Number(tarif_kg),
      });
    }
  }

  for (const u of [
    { username: "caissier", password: "caissier123", role: "caissier", nom: "Caissier" },
    { username: "marchandise", password: "marchandise123", role: "marchandise", nom: "Administrateur des marchandises" },
    { username: "admin", password: "admin123", role: "admin", nom: "Administrateur" },
  ]) {
    state.users.push({
      id: seq.users++,
      username: u.username,
      password_hash: bcrypt.hashSync(u.password, 8),
      role: u.role,
      nom: u.nom,
      actif: true,
    });
  }

  // Helpers
  const norm = (s) => s.replace(/\s+/g, " ").trim();
  const fmtDate = (d, fmt = "YYYY-MM-DD") => {
    const s = String(d || "").slice(0, 10);
    if (fmt === "YYYY-MM") return s.slice(0, 7);
    if (fmt === "YYYY") return s.slice(0, 4);
    return s;
  };
  const extractFormat = (sql) => {
    const m = sql.match(/TO_CHAR\([^,]+,'([^']+)'\)/i);
    return m ? m[1] : "YYYY-MM-DD";
  };

  function filterPassagers(sql, params) {
    let rows = state.passagers.slice();
    const conds = [];
    // Parse $-indexed predicates present in passagers.js & stats.js
    const addMatch = (regex, fn) => {
      const m = sql.match(regex);
      if (m) conds.push(() => fn(params[Number(m[1]) - 1]));
    };
    addMatch(/p\.date\s*>=\s*\$(\d+)/i, (v) => { rows = rows.filter((p) => p.date >= v); });
    addMatch(/p\.date\s*<=\s*\$(\d+)/i, (v) => { rows = rows.filter((p) => p.date <= v); });
    addMatch(/p\.date\s*=\s*\$(\d+)/i, (v) => { rows = rows.filter((p) => p.date === v); });
    addMatch(/p\.zone_id\s*=\s*\$(\d+)/i, (v) => { rows = rows.filter((p) => p.zone_id === Number(v)); });
    addMatch(/p\.caissier_id\s*=\s*\$(\d+)/i, (v) => { rows = rows.filter((p) => p.caissier_id === Number(v)); });
    addMatch(/p\.nom_passager\s+ILIKE\s+\$(\d+)/i, (v) => {
      const needle = String(v).replace(/%/g, "").toLowerCase();
      rows = rows.filter(
        (p) =>
          String(p.nom_passager || "").toLowerCase().includes(needle) ||
          String(p.telephone || "").toLowerCase().includes(needle)
      );
    });
    conds.forEach((fn) => fn());
    return rows;
  }

  function filterMarchandises(sql, params) {
    let rows = state.marchandises.slice();
    const run = (regex, fn) => {
      const m = sql.match(regex);
      if (m) fn(params[Number(m[1]) - 1]);
    };
    run(/m\.date\s*>=\s*\$(\d+)/i, (v) => { rows = rows.filter((m) => m.date >= v); });
    run(/m\.date\s*<=\s*\$(\d+)/i, (v) => { rows = rows.filter((m) => m.date <= v); });
    run(/m\.date\s*=\s*\$(\d+)/i, (v) => { rows = rows.filter((m) => m.date === v); });
    run(/EXTRACT\(MONTH FROM m\.date\)\s*=\s*\$(\d+)/i, (v) => {
      rows = rows.filter((m) => Number(String(m.date).slice(5, 7)) === Number(v));
    });
    run(/EXTRACT\(YEAR FROM m\.date\)\s*=\s*\$(\d+)/i, (v) => {
      rows = rows.filter((m) => Number(String(m.date).slice(0, 4)) === Number(v));
    });
    run(/m\.statut\s*=\s*\$(\d+)/i, (v) => { rows = rows.filter((m) => m.statut === v); });
    run(/\(m\.gare_depart_id\s*=\s*\$(\d+)/i, (v) => {
      const gid = Number(v);
      rows = rows.filter((m) => m.gare_depart_id === gid || m.gare_arrivee_id === gid);
    });
    run(/m\.agent_id\s*=\s*\$(\d+)/i, (v) => { rows = rows.filter((m) => m.agent_id === Number(v)); });
    run(/m\.expediteur_nom\s+ILIKE\s+\$(\d+)/i, (v) => {
      const needle = String(v).replace(/%/g, "").toLowerCase();
      rows = rows.filter(
        (m) =>
          String(m.expediteur_nom || "").toLowerCase().includes(needle) ||
          String(m.destinataire_nom || "").toLowerCase().includes(needle) ||
          String(m.client || "").toLowerCase().includes(needle)
      );
    });
    return rows;
  }

  function joinPassager(p) {
    const gd = state.gares.find((g) => g.id === p.gare_depart_id);
    const ga = state.gares.find((g) => g.id === p.gare_arrivee_id);
    const z = state.zones.find((zn) => zn.id === p.zone_id);
    const t = state.tarifs.find((tf) => tf.id === p.tarif_id);
    const u = state.users.find((us) => us.id === p.caissier_id);
    return {
      ...p,
      date: fmtDate(p.date),
      gare_depart_nom: gd?.nom ?? null,
      gare_depart_code: gd?.code ?? null,
      gare_arrivee_nom: ga?.nom ?? null,
      gare_arrivee_code: ga?.code ?? null,
      zone_numero: z?.numero ?? null,
      tarif_categorie: t?.categorie ?? null,
      caissier_nom: u ? u.nom || u.username : null,
    };
  }

  function joinMarchandise(m) {
    const gd = state.gares.find((g) => g.id === m.gare_depart_id);
    const ga = state.gares.find((g) => g.id === m.gare_arrivee_id);
    const u = state.users.find((us) => us.id === m.agent_id);
    return {
      ...m,
      date: fmtDate(m.date),
      gare_depart_nom: gd?.nom ?? null,
      gare_depart_code: gd?.code ?? null,
      gare_arrivee_nom: ga?.nom ?? null,
      gare_arrivee_code: ga?.code ?? null,
      agent_nom: u ? u.nom || u.username : null,
    };
  }

  function joinFacture(f) {
    const gd = state.gares.find((g) => g.id === f.gare_depart_id);
    const ga = state.gares.find((g) => g.id === f.gare_arrivee_id);
    const u = state.users.find((us) => us.id === f.agent_id);
    const lignes = state.marchandises.filter((m) => m.facture_id === f.id);
    return {
      ...f,
      date: fmtDate(f.date),
      gare_depart_nom: gd?.nom ?? null,
      gare_arrivee_nom: ga?.nom ?? null,
      agent_nom: u ? u.nom || u.username : null,
      nb_lignes: lignes.length,
      total_colis: lignes.reduce((s, l) => s + Number(l.nombre_colis || 0), 0),
    };
  }

  async function query(rawSql, params = []) {
    const sql = norm(rawSql);
    if (/^(BEGIN|COMMIT|ROLLBACK)$/i.test(sql)) return { rows: [], rowCount: 0 };

    // ---------- USERS ----------
    if (/^SELECT \* FROM users WHERE username=\$1$/i.test(sql)) {
      return { rows: state.users.filter((u) => u.username === params[0]) };
    }
    if (/^SELECT id, username, role, nom, actif FROM users WHERE id=\$1$/i.test(sql)) {
      const u = state.users.find((x) => x.id === Number(params[0]));
      return { rows: u ? [{ id: u.id, username: u.username, role: u.role, nom: u.nom, actif: u.actif }] : [] };
    }
    if (/^SELECT u\.id, COALESCE\(u\.nom, u\.username\) AS nom FROM users u/i.test(sql)) {
      const isMarch = /u\.role = 'marchandise'/i.test(sql);
      const rows = state.users
        .filter((u) =>
          isMarch
            ? u.role === "marchandise" || state.marchandises.some((m) => m.agent_id === u.id)
            : u.role === "caissier" || state.passagers.some((p) => p.caissier_id === u.id)
        )
        .map((u) => ({ id: u.id, nom: u.nom || u.username }))
        .sort((a, b) => a.nom.localeCompare(b.nom));
      return { rows };
    }
    if (/^SELECT u\.id, u\.username, u\.nom, u\.role, u\.actif/i.test(sql)) {
      const rows = state.users
        .map((u) => ({
          id: u.id,
          username: u.username,
          nom: u.nom,
          role: u.role,
          actif: u.actif,
          nb_ventes:
            state.passagers.filter((p) => p.caissier_id === u.id).length +
            state.marchandises.filter((m) => m.agent_id === u.id).length,
        }))
        .sort((a, b) => a.role.localeCompare(b.role) || a.username.localeCompare(b.username));
      return { rows };
    }
    if (/^SELECT id FROM users WHERE LOWER\(username\)=LOWER\(\$1\) AND id <> \$2$/i.test(sql)) {
      const rows = state.users
        .filter((u) => u.username.toLowerCase() === String(params[0]).toLowerCase() && u.id !== Number(params[1]))
        .map((u) => ({ id: u.id }));
      return { rows };
    }
    if (/^SELECT COUNT\(\*\)::int AS n FROM users WHERE role='admin' AND actif AND id <> \$1$/i.test(sql)) {
      const n = state.users.filter((u) => u.role === "admin" && u.actif && u.id !== Number(params[0])).length;
      return { rows: [{ n }] };
    }
    if (/^INSERT INTO users \(username,password_hash,role,nom\)/i.test(sql)) {
      const u = {
        id: seq.users++,
        username: params[0],
        password_hash: params[1],
        role: params[2],
        nom: params[3],
        actif: true,
      };
      state.users.push(u);
      return { rows: [{ id: u.id, username: u.username, nom: u.nom, role: u.role, actif: u.actif }] };
    }
    if (/^SELECT \* FROM users WHERE id=\$1$/i.test(sql)) {
      return { rows: state.users.filter((u) => u.id === Number(params[0])) };
    }
    if (/^UPDATE users SET username=\$1, nom=\$2, role=\$3, actif=\$4, password_hash=\$5 WHERE id=\$6/i.test(sql)) {
      const u = state.users.find((x) => x.id === Number(params[5]));
      if (!u) return { rows: [] };
      u.username = params[0];
      u.nom = params[1];
      u.role = params[2];
      u.actif = Boolean(params[3]);
      u.password_hash = params[4];
      return { rows: [{ id: u.id, username: u.username, nom: u.nom, role: u.role, actif: u.actif }] };
    }
    if (/SELECT \(\(SELECT COUNT\(\*\) FROM passagers WHERE caissier_id=\$1\)/i.test(sql)) {
      const id = Number(params[0]);
      const n =
        state.passagers.filter((p) => p.caissier_id === id).length +
        state.marchandises.filter((m) => m.agent_id === id).length;
      return { rows: [{ n }] };
    }
    if (/^DELETE FROM users WHERE id=\$1$/i.test(sql)) {
      const before = state.users.length;
      state.users = state.users.filter((u) => u.id !== Number(params[0]));
      return { rows: [], rowCount: before - state.users.length };
    }

    // ---------- ZONES ----------
    if (/^SELECT \* FROM zones\b/i.test(sql)) {
      let rows = state.zones.slice();
      if (/WHERE actif/i.test(sql)) rows = rows.filter((z) => z.actif);
      if (/WHERE id=\$1/i.test(sql)) rows = rows.filter((z) => z.id === Number(params[0]));
      rows.sort((a, b) => a.numero - b.numero);
      return { rows };
    }
    if (/^SELECT id FROM zones WHERE numero=\$1 AND id <> \$2$/i.test(sql)) {
      return { rows: state.zones.filter((z) => z.numero === Number(params[0]) && z.id !== Number(params[1])).map((z) => ({ id: z.id })) };
    }
    if (/^SELECT id FROM zones WHERE numero=\$1 ORDER BY id LIMIT 1$/i.test(sql)) {
      const z = state.zones.find((x) => x.numero === Number(params[0]));
      return { rows: z ? [{ id: z.id }] : [] };
    }
    if (/^SELECT id, numero FROM zones WHERE numero <= \$1 ORDER BY numero DESC LIMIT 1$/i.test(sql)) {
      const matches = state.zones.filter((z) => z.numero <= Number(params[0])).sort((a, b) => b.numero - a.numero);
      return { rows: matches.length ? [{ id: matches[0].id, numero: matches[0].numero }] : [] };
    }
    if (/^SELECT numero FROM zones WHERE id=\$1$/i.test(sql)) {
      const z = state.zones.find((x) => x.id === Number(params[0]));
      return { rows: z ? [{ numero: z.numero }] : [] };
    }
    if (/^SELECT 1 FROM zones WHERE numero=\$1$/i.test(sql)) {
      return { rows: state.zones.some((z) => z.numero === Number(params[0])) ? [{ "?column?": 1 }] : [] };
    }
    if (/^INSERT INTO zones \(numero,nom,actif\)/i.test(sql)) {
      const z = { id: seq.zones++, numero: Number(params[0]), nom: params[1], actif: Boolean(params[2]) };
      state.zones.push(z);
      return { rows: [z] };
    }
    if (/^SELECT COUNT\(\*\) AS n FROM marchandises WHERE zone=\$1$/i.test(sql)) {
      const n = state.marchandises.filter((m) => m.zone === Number(params[0])).length;
      return { rows: [{ n }] };
    }
    if (/^UPDATE tarifs_marchandise SET zone=\$2 WHERE zone=\$1$/i.test(sql)) {
      state.tarifs_marchandise.forEach((t) => {
        if (t.zone === Number(params[0])) t.zone = Number(params[1]);
      });
      return { rows: [] };
    }
    if (/^UPDATE zones SET numero=\$1,nom=\$2,actif=\$3 WHERE id=\$4/i.test(sql)) {
      const z = state.zones.find((x) => x.id === Number(params[3]));
      if (!z) return { rows: [] };
      z.numero = Number(params[0]);
      z.nom = params[1];
      z.actif = Boolean(params[2]);
      return { rows: [z] };
    }
    if (/SELECT \(SELECT COUNT\(\*\) FROM gares WHERE zone_id=\$1\)::int AS gares/i.test(sql)) {
      const id = Number(params[0]);
      const num = Number(params[1]);
      return {
        rows: [
          {
            gares: state.gares.filter((g) => g.zone_id === id).length,
            tarifs: state.tarifs.filter((t) => t.zone_id === id).length,
            ventes: state.passagers.filter((p) => p.zone_id === id).length,
            marchandises: state.marchandises.filter((m) => m.zone === num).length,
          },
        ],
      };
    }
    if (/^DELETE FROM tarifs_marchandise WHERE zone=\$1$/i.test(sql)) {
      state.tarifs_marchandise = state.tarifs_marchandise.filter((t) => t.zone !== Number(params[0]));
      return { rows: [] };
    }
    if (/^DELETE FROM zones WHERE id=\$1$/i.test(sql)) {
      const before = state.zones.length;
      state.zones = state.zones.filter((z) => z.id !== Number(params[0]));
      return { rows: [], rowCount: before - state.zones.length };
    }

    // ---------- GARES ----------
    if (/^SELECT g\.\*, z\.numero AS zone_numero, z\.nom AS zone_nom FROM gares g/i.test(sql)) {
      let rows = state.gares.slice();
      if (/WHERE g\.actif/i.test(sql)) rows = rows.filter((g) => g.actif);
      rows = rows.map((g) => {
        const z = state.zones.find((zn) => zn.id === g.zone_id);
        return { ...g, zone_numero: z?.numero ?? null, zone_nom: z?.nom ?? null };
      });
      rows.sort((a, b) => (a.nom === "Fianarantsoa" ? -1 : b.nom === "Fianarantsoa" ? 1 : a.id - b.id));
      return { rows };
    }
    if (/^SELECT g\.id, z\.numero FROM gares g LEFT JOIN zones z ON g\.zone_id=z\.id WHERE g\.id = ANY\(\$1\)$/i.test(sql)) {
      const ids = (params[0] || []).map(Number);
      const rows = state.gares
        .filter((g) => ids.includes(g.id))
        .map((g) => ({ id: g.id, numero: state.zones.find((z) => z.id === g.zone_id)?.numero ?? null }));
      return { rows };
    }
    if (/^SELECT g\.id, g\.nom, z\.numero FROM gares g LEFT JOIN zones z ON g\.zone_id=z\.id WHERE g\.id = ANY\(\$1\)$/i.test(sql)) {
      const ids = (params[0] || []).map(Number);
      const rows = state.gares
        .filter((g) => ids.includes(g.id))
        .map((g) => ({ id: g.id, nom: g.nom, numero: state.zones.find((z) => z.id === g.zone_id)?.numero ?? null }));
      return { rows };
    }
    if (/^SELECT nom FROM gares WHERE UPPER\(code\)=UPPER\(\$1\) AND id <> \$2$/i.test(sql)) {
      return {
        rows: state.gares
          .filter((g) => g.code.toUpperCase() === String(params[0]).toUpperCase() && g.id !== Number(params[1]))
          .map((g) => ({ nom: g.nom })),
      };
    }
    if (/^INSERT INTO gares \(nom,code,zone_id,actif\)/i.test(sql)) {
      const g = { id: seq.gares++, nom: params[0], code: params[1], zone_id: params[2] ? Number(params[2]) : null, actif: Boolean(params[3]) };
      state.gares.push(g);
      return { rows: [g] };
    }
    if (/^SELECT \* FROM gares WHERE id=\$1$/i.test(sql)) {
      return { rows: state.gares.filter((g) => g.id === Number(params[0])) };
    }
    if (/^UPDATE gares SET nom=\$1,code=\$2,zone_id=\$3,actif=\$4 WHERE id=\$5/i.test(sql)) {
      const g = state.gares.find((x) => x.id === Number(params[4]));
      if (!g) return { rows: [] };
      g.nom = params[0];
      g.code = params[1];
      g.zone_id = params[2] ? Number(params[2]) : null;
      g.actif = Boolean(params[3]);
      return { rows: [g] };
    }
    if (/SELECT \(SELECT COUNT\(\*\) FROM passagers WHERE gare_depart_id=\$1 OR gare_arrivee_id=\$1\)/i.test(sql)) {
      const id = Number(params[0]);
      const n =
        state.passagers.filter((p) => p.gare_depart_id === id || p.gare_arrivee_id === id).length +
        state.marchandises.filter((m) => m.gare_depart_id === id || m.gare_arrivee_id === id).length;
      return { rows: [{ n }] };
    }
    if (/^DELETE FROM gares WHERE id=\$1$/i.test(sql)) {
      const before = state.gares.length;
      state.gares = state.gares.filter((g) => g.id !== Number(params[0]));
      return { rows: [], rowCount: before - state.gares.length };
    }

    // ---------- TARIFS ----------
    if (/^SELECT t\.\*, z\.numero AS zone_numero FROM tarifs t/i.test(sql)) {
      let rows = state.tarifs.slice();
      if (/WHERE t\.actif/i.test(sql)) rows = rows.filter((t) => t.actif);
      rows = rows.map((t) => ({
        ...t,
        zone_numero: state.zones.find((z) => z.id === t.zone_id)?.numero ?? null,
      }));
      return { rows };
    }
    if (/^SELECT id FROM tarifs WHERE LOWER\(categorie\)=LOWER\(\$1\) AND COALESCE\(zone_id,0\)=\$2 AND id <> \$3$/i.test(sql)) {
      const rows = state.tarifs
        .filter(
          (t) =>
            t.categorie.toLowerCase() === String(params[0]).toLowerCase() &&
            (t.zone_id || 0) === Number(params[1]) &&
            t.id !== Number(params[2])
        )
        .map((t) => ({ id: t.id }));
      return { rows };
    }
    if (/^INSERT INTO tarifs \(categorie,description,montant,zone_id,actif\)/i.test(sql)) {
      const t = {
        id: seq.tarifs++,
        categorie: params[0],
        description: params[1],
        montant: Number(params[2]),
        zone_id: params[3] ? Number(params[3]) : null,
        actif: Boolean(params[4]),
      };
      state.tarifs.push(t);
      return { rows: [t] };
    }
    if (/^SELECT \* FROM tarifs WHERE id=\$1$/i.test(sql)) {
      return { rows: state.tarifs.filter((t) => t.id === Number(params[0])) };
    }
    if (/^SELECT \* FROM tarifs WHERE LOWER\(categorie\)=LOWER\(\$1\) AND actif AND \(zone_id=\$2 OR zone_id IS NULL\)/i.test(sql)) {
      const cat = String(params[0]).toLowerCase();
      const zid = params[1] ? Number(params[1]) : null;
      const matches = state.tarifs
        .filter((t) => t.categorie.toLowerCase() === cat && t.actif && (t.zone_id === zid || t.zone_id === null))
        .sort((a, b) => (a.zone_id === null ? 1 : 0) - (b.zone_id === null ? 1 : 0) || a.id - b.id);
      return { rows: matches.slice(0, 1) };
    }
    if (/^UPDATE tarifs SET categorie=\$1,description=\$2,montant=\$3,zone_id=\$4,actif=\$5 WHERE id=\$6/i.test(sql)) {
      const t = state.tarifs.find((x) => x.id === Number(params[5]));
      if (!t) return { rows: [] };
      t.categorie = params[0];
      t.description = params[1];
      t.montant = Number(params[2]);
      t.zone_id = params[3] ? Number(params[3]) : null;
      t.actif = Boolean(params[4]);
      return { rows: [t] };
    }
    if (/^SELECT COUNT\(\*\)::int AS n FROM passagers WHERE tarif_id=\$1$/i.test(sql)) {
      return { rows: [{ n: state.passagers.filter((p) => p.tarif_id === Number(params[0])).length }] };
    }
    if (/^DELETE FROM tarifs WHERE id=\$1$/i.test(sql)) {
      const before = state.tarifs.length;
      state.tarifs = state.tarifs.filter((t) => t.id !== Number(params[0]));
      return { rows: [], rowCount: before - state.tarifs.length };
    }
    if (/^SELECT categorie FROM tarifs WHERE actif GROUP BY categorie ORDER BY MIN\(id\)$/i.test(sql)) {
      const seen = new Set();
      const rows = [];
      for (const t of state.tarifs.filter((x) => x.actif).sort((a, b) => a.id - b.id)) {
        if (!seen.has(t.categorie)) {
          seen.add(t.categorie);
          rows.push({ categorie: t.categorie });
        }
      }
      return { rows };
    }

    // ---------- PASSAGERS ----------
    if (/^SELECT p\.id, TO_CHAR\(p\.date,'YYYY-MM-DD'\) AS date/i.test(sql)) {
      let rows = filterPassagers(sql, params).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
      const limM = sql.match(/LIMIT (\d+) OFFSET (\d+)/i);
      if (limM) {
        const limit = Number(limM[1]);
        const offset = Number(limM[2]);
        rows = rows.slice(offset, offset + limit);
      }
      return { rows: rows.map(joinPassager) };
    }
    if (/^SELECT COUNT\(\*\)::int AS total, COALESCE\(SUM\(p\.nombre\),0\)::int AS passagers, COALESCE\(SUM\(p\.montant\),0\)::float8 AS montant FROM passagers p/i.test(sql)) {
      const rows = filterPassagers(sql, params);
      return {
        rows: [
          {
            total: rows.length,
            passagers: rows.reduce((s, p) => s + Number(p.nombre || 0), 0),
            montant: rows.reduce((s, p) => s + Number(p.montant || 0), 0),
          },
        ],
      };
    }
    if (/^SELECT nom_passager FROM passagers WHERE telephone=\$1/i.test(sql)) {
      const rows = state.passagers
        .filter((p) => p.telephone === params[0] && p.nom_passager != null)
        .sort((a, b) => b.id - a.id);
      return { rows: rows.length ? [{ nom_passager: rows[0].nom_passager }] : [] };
    }
    if (/^INSERT INTO passagers/i.test(sql)) {
      const p = {
        id: seq.passagers++,
        date: fmtDate(params[0]),
        heure: params[1],
        nom_passager: params[2],
        telephone: params[3],
        gare_depart_id: Number(params[4]),
        gare_arrivee_id: Number(params[5]),
        zone_id: params[6] ? Number(params[6]) : null,
        tarif_id: Number(params[7]),
        billet: params[8],
        nombre: Number(params[9]),
        montant: Number(params[10]),
        caissier_id: Number(params[11]),
        created_at: new Date().toISOString(),
      };
      state.passagers.push(p);
      return { rows: [p] };
    }
    if (/^UPDATE passagers SET date=\$1/i.test(sql)) {
      const p = state.passagers.find((x) => x.id === Number(params[11]));
      if (!p) return { rows: [] };
      Object.assign(p, {
        date: fmtDate(params[0]),
        heure: params[1],
        nom_passager: params[2],
        telephone: params[3],
        gare_depart_id: Number(params[4]),
        gare_arrivee_id: Number(params[5]),
        zone_id: params[6] ? Number(params[6]) : null,
        tarif_id: Number(params[7]),
        billet: params[8],
        nombre: Number(params[9]),
        montant: Number(params[10]),
      });
      return { rows: [p] };
    }
    if (/^DELETE FROM passagers WHERE id=\$1$/i.test(sql)) {
      const before = state.passagers.length;
      state.passagers = state.passagers.filter((p) => p.id !== Number(params[0]));
      return { rows: [], rowCount: before - state.passagers.length };
    }

    // ---------- STATS VOYAGEURS ----------
    if (/FROM passagers p/i.test(sql) && /COALESCE\(SUM\(p\.nombre\),0\)::int AS passagers/i.test(sql)) {
      const rows = filterPassagers(sql, params);
      if (/MIN\(p\.date\) AS debut/i.test(sql)) {
        const dates = rows.map((p) => p.date).sort();
        const gares = new Set(rows.map((p) => p.gare_depart_id).filter(Boolean)).size;
        return {
          rows: [
            {
              passagers: rows.reduce((s, p) => s + Number(p.nombre || 0), 0),
              montant: rows.reduce((s, p) => s + Number(p.montant || 0), 0),
              reservations: rows.length,
              gares,
              debut: dates[0] || null,
              fin: dates[dates.length - 1] || null,
            },
          ],
        };
      }
      if (/AS periode,/i.test(sql)) {
        const fmt = extractFormat(sql);
        const groups = new Map();
        for (const p of rows.map(joinPassager)) {
          const periode = fmtDate(p.date, fmt);
          const depart = p.gare_depart_nom || "Inconnu";
          const arrivee = p.gare_arrivee_nom || "Inconnu";
          const zone = p.zone_numero == null ? "Sans zone" : "Zone " + p.zone_numero;
          const categorie = p.tarif_categorie || "Sans catégorie";
          const key = [periode, depart, arrivee, zone, categorie].join("|");
          if (!groups.has(key)) {
            groups.set(key, { periode, depart, arrivee, zone, categorie, passagers: 0, montant: 0, reservations: 0 });
          }
          const g = groups.get(key);
          g.passagers += Number(p.nombre || 0);
          g.montant += Number(p.montant || 0);
          g.reservations += 1;
        }
        return { rows: Array.from(groups.values()) };
      }
      if (/AS billet,/i.test(sql)) {
        const groups = new Map();
        for (const p of rows.map(joinPassager)) {
          const date = fmtDate(p.date);
          const depart = p.gare_depart_nom || "Inconnu";
          const arrivee = p.gare_arrivee_nom || "Inconnu";
          const billet = p.billet === "PPS" ? "PPS" : "FIXE";
          const categorie = p.tarif_categorie || "Sans catégorie";
          const key = [date, depart, arrivee, billet, categorie].join("|");
          if (!groups.has(key)) {
            groups.set(key, { date, depart, arrivee, zone_numero: p.zone_numero, billet, categorie, nombre: 0, montant: 0 });
          }
          const g = groups.get(key);
          g.nombre += Number(p.nombre || 0);
          g.montant += Number(p.montant || 0);
        }
        return { rows: Array.from(groups.values()) };
      }
      if (/AS name,/i.test(sql)) {
        const groups = new Map();
        const joined = rows.map(joinPassager);
        for (const p of joined) {
          let name = "Inconnu";
          if (/gd\.nom/i.test(sql)) name = p.gare_depart_nom || "Inconnu";
          else if (/ga\.nom/i.test(sql)) name = p.gare_arrivee_nom || "Inconnu";
          else if (/z\.numero/i.test(sql)) name = p.zone_numero == null ? "Sans zone" : "Zone " + p.zone_numero;
          else if (/t\.categorie/i.test(sql)) name = p.tarif_categorie || "Sans catégorie";
          else if (/u\.nom/i.test(sql)) name = p.caissier_nom || "Inconnu";
          else if (/TO_CHAR\(p\.date/i.test(sql)) name = fmtDate(p.date, extractFormat(sql));
          if (!groups.has(name)) groups.set(name, { name, passagers: 0, montant: 0, reservations: 0 });
          const g = groups.get(name);
          g.passagers += Number(p.nombre || 0);
          g.montant += Number(p.montant || 0);
          g.reservations += 1;
        }
        return { rows: Array.from(groups.values()).sort((a, b) => String(a.name).localeCompare(String(b.name))) };
      }
      return {
        rows: [
          {
            passagers: rows.reduce((s, p) => s + Number(p.nombre || 0), 0),
            montant: rows.reduce((s, p) => s + Number(p.montant || 0), 0),
            reservations: rows.length,
          },
        ],
      };
    }
    if (/^SELECT COUNT\(\*\)::int AS n, COUNT\(DISTINCT p\.gare_depart_id\)::int AS gares FROM passagers p/i.test(sql)) {
      const rows = filterPassagers(sql, params);
      return { rows: [{ n: rows.length, gares: new Set(rows.map((p) => p.gare_depart_id).filter(Boolean)).size }] };
    }

    // ---------- TYPES & PARAMETRES MARCHANDISE ----------
    if (/^SELECT id, nom, actif FROM types_marchandise/i.test(sql)) {
      let rows = state.types_marchandise.slice();
      if (/WHERE actif/i.test(sql)) rows = rows.filter((t) => t.actif);
      return { rows: rows.map((t) => ({ id: t.id, nom: t.nom, actif: t.actif })) };
    }
    if (/^SELECT nom FROM types_marchandise WHERE actif ORDER BY id$/i.test(sql)) {
      return { rows: state.types_marchandise.filter((t) => t.actif).map((t) => ({ nom: t.nom })) };
    }
    if (/^SELECT nom, actif FROM types_marchandise$/i.test(sql)) {
      return { rows: state.types_marchandise.map((t) => ({ nom: t.nom, actif: t.actif })) };
    }
    if (/^SELECT 1 FROM types_marchandise WHERE LOWER\(nom\)=LOWER\(\$1\) AND id <> \$2$/i.test(sql)) {
      const ok = state.types_marchandise.some(
        (t) => t.nom.toLowerCase() === String(params[0]).toLowerCase() && t.id !== Number(params[1])
      );
      return { rows: ok ? [{ "?column?": 1 }] : [] };
    }
    if (/^SELECT 1 FROM types_marchandise WHERE nom=\$1$/i.test(sql)) {
      return { rows: state.types_marchandise.some((t) => t.nom === params[0]) ? [{ "?column?": 1 }] : [] };
    }
    if (/^INSERT INTO types_marchandise \(nom, actif\)/i.test(sql)) {
      const t = { id: seq.types_marchandise++, nom: params[0], actif: Boolean(params[1]), tva_taux: 20 };
      state.types_marchandise.push(t);
      return { rows: [{ id: t.id, nom: t.nom, actif: t.actif }] };
    }
    if (/^SELECT \* FROM types_marchandise WHERE id=\$1$/i.test(sql) || /^SELECT nom FROM types_marchandise WHERE id=\$1$/i.test(sql)) {
      return { rows: state.types_marchandise.filter((t) => t.id === Number(params[0])) };
    }
    if (/^UPDATE types_marchandise SET nom=\$1, actif=\$2 WHERE id=\$3/i.test(sql)) {
      const t = state.types_marchandise.find((x) => x.id === Number(params[2]));
      if (!t) return { rows: [] };
      t.nom = params[0];
      t.actif = Boolean(params[1]);
      return { rows: [{ id: t.id, nom: t.nom, actif: t.actif }] };
    }
    if (/^UPDATE marchandises SET type_marchandise=\$2 WHERE type_marchandise=\$1$/i.test(sql)) {
      state.marchandises.forEach((m) => { if (m.type_marchandise === params[0]) m.type_marchandise = params[1]; });
      return { rows: [] };
    }
    if (/^UPDATE tarifs_marchandise SET type=\$2 WHERE type=\$1$/i.test(sql)) {
      state.tarifs_marchandise.forEach((t) => { if (t.type === params[0]) t.type = params[1]; });
      return { rows: [] };
    }
    if (/^SELECT COUNT\(\*\) AS n FROM marchandises WHERE type_marchandise=\$1$/i.test(sql)) {
      return { rows: [{ n: state.marchandises.filter((m) => m.type_marchandise === params[0]).length }] };
    }
    if (/^DELETE FROM types_marchandise WHERE id=\$1$/i.test(sql)) {
      state.types_marchandise = state.types_marchandise.filter((t) => t.id !== Number(params[0]));
      return { rows: [] };
    }

    if (/^SELECT type, (?:zone, )?tarif_kg::float8 AS tarif_kg FROM tarifs_marchandise/i.test(sql)) {
      let rows = state.tarifs_marchandise.slice();
      if (/WHERE zone=\$1/i.test(sql)) rows = rows.filter((t) => t.zone === Number(params[0]));
      rows.sort((a, b) => a.zone - b.zone || a.type.localeCompare(b.type));
      return { rows: rows.map((t) => ({ type: t.type, zone: t.zone, tarif_kg: Number(t.tarif_kg) })) };
    }
    if (/^INSERT INTO tarifs_marchandise \(type, zone, tarif_kg\)/i.test(sql)) {
      let existing = state.tarifs_marchandise.find((t) => t.type === params[0] && t.zone === Number(params[1]));
      if (existing) existing.tarif_kg = Number(params[2]);
      else {
        existing = { id: seq.tarifs_marchandise++, type: params[0], zone: Number(params[1]), tarif_kg: Number(params[2]) };
        state.tarifs_marchandise.push(existing);
      }
      return { rows: [{ type: existing.type, zone: existing.zone, tarif_kg: existing.tarif_kg }] };
    }
    if (/^SELECT valeur FROM parametres_marchandise WHERE cle='piqure_montant'$/i.test(sql)) {
      const p = state.parametres_marchandise.find((x) => x.cle === "piqure_montant");
      return { rows: p ? [{ valeur: p.valeur }] : [] };
    }
    if (/^INSERT INTO parametres_marchandise \(cle, valeur\) VALUES \('piqure_montant',\$1\)/i.test(sql)) {
      let p = state.parametres_marchandise.find((x) => x.cle === "piqure_montant");
      if (p) p.valeur = String(params[0]);
      else state.parametres_marchandise.push({ cle: "piqure_montant", valeur: String(params[0]) });
      return { rows: [] };
    }

    // ---------- FACTURES ----------
    if (/^SELECT f\.id, TO_CHAR\(f\.date,'YYYY-MM-DD'\) AS date/i.test(sql)) {
      let rows = state.factures.slice();
      if (/WHERE f\.date = \$1/i.test(sql)) rows = rows.filter((f) => f.date === params[0]);
      if (/WHERE f\.id=\$1/i.test(sql)) rows = rows.filter((f) => f.id === Number(params[0]));
      rows.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
      return { rows: rows.slice(0, 200).map(joinFacture) };
    }
    if (/^SELECT id, nature AS designation, type_marchandise AS type/i.test(sql)) {
      const rows = state.marchandises
        .filter((m) => m.facture_id === Number(params[0]))
        .sort((a, b) => a.id - b.id)
        .map((m) => ({
          id: m.id,
          designation: m.nature,
          type: m.type_marchandise,
          sigle: m.sigle,
          nombre_colis: m.nombre_colis,
          poids_kg: Number(m.poids_kg),
          tarif_kg: Number(m.tarif_kg),
          montant_ht: Number(m.montant),
        }));
      return { rows };
    }
    if (/^INSERT INTO factures/i.test(sql)) {
      const f = {
        id: seq.factures++,
        date: fmtDate(params[0]),
        heure: params[1],
        client: params[2],
        tel: params[3],
        gare_depart_id: Number(params[4]),
        gare_arrivee_id: Number(params[5]),
        zone: Number(params[6]),
        total_ht: Number(params[7]),
        total_tva: 0,
        piqure_taux: 0,
        piqure: Number(params[8]),
        net: Number(params[9]),
        agent_id: Number(params[10]),
        created_at: new Date().toISOString(),
      };
      state.factures.push(f);
      return { rows: [{ id: f.id }] };
    }
    if (/^SELECT agent_id FROM factures WHERE id=\$1$/i.test(sql)) {
      const f = state.factures.find((x) => x.id === Number(params[0]));
      return { rows: f ? [{ agent_id: f.agent_id }] : [] };
    }
    if (/^UPDATE factures SET date=\$1/i.test(sql)) {
      const f = state.factures.find((x) => x.id === Number(params[10]));
      if (!f) return { rows: [] };
      Object.assign(f, {
        date: fmtDate(params[0]),
        heure: params[1],
        client: params[2],
        tel: params[3],
        gare_depart_id: Number(params[4]),
        gare_arrivee_id: Number(params[5]),
        zone: Number(params[6]),
        total_ht: Number(params[7]),
        piqure: Number(params[8]),
        net: Number(params[9]),
      });
      return { rows: [] };
    }
    if (/^DELETE FROM marchandises WHERE facture_id=\$1$/i.test(sql)) {
      state.marchandises = state.marchandises.filter((m) => m.facture_id !== Number(params[0]));
      return { rows: [] };
    }
    if (/^SELECT \(SELECT COUNT\(\*\) FROM factures\)::int AS factures/i.test(sql)) {
      return { rows: [{ factures: state.factures.length, lignes: state.marchandises.length }] };
    }
    if (/^WITH l AS \(DELETE FROM marchandises RETURNING 1\) DELETE FROM factures$/i.test(sql)) {
      state.marchandises = [];
      state.factures = [];
      return { rows: [] };
    }
    if (/^DELETE FROM factures WHERE id=\$1$/i.test(sql)) {
      const id = Number(params[0]);
      const before = state.factures.length;
      state.factures = state.factures.filter((f) => f.id !== id);
      state.marchandises = state.marchandises.filter((m) => m.facture_id !== id);
      return { rows: [], rowCount: before - state.factures.length };
    }

    // ---------- MARCHANDISES ----------
    if (/^INSERT INTO marchandises/i.test(sql)) {
      const m = {
        id: seq.marchandises++,
        facture_id: Number(params[0]),
        date: fmtDate(params[1]),
        heure: params[2],
        gare_depart_id: Number(params[3]),
        gare_arrivee_id: Number(params[4]),
        client: params[5],
        tel: params[6],
        nature: params[7],
        type_marchandise: params[8],
        sigle: params[9],
        nombre_colis: Number(params[10]),
        poids_kg: Number(params[11]),
        zone: Number(params[12]),
        tarif_kg: Number(params[13]),
        tva_taux: 0,
        tva: 0,
        montant: Number(params[14]),
        statut: "enregistre",
        agent_id: Number(params[15]),
        town: 0,
        expediteur_nom: null,
        expediteur_tel: null,
        destinataire_nom: null,
        destinataire_tel: null,
        created_at: new Date().toISOString(),
      };
      state.marchandises.push(m);
      return { rows: [m] };
    }
    if (/^SELECT m\.id, TO_CHAR\(m\.date,'YYYY-MM-DD'\) AS date/i.test(sql)) {
      let rows = filterMarchandises(sql, params).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
      const limM = sql.match(/LIMIT (\d+) OFFSET (\d+)/i);
      if (limM) {
        rows = rows.slice(Number(limM[2]), Number(limM[2]) + Number(limM[1]));
      }
      return { rows: rows.map(joinMarchandise) };
    }
    if (/^SELECT COUNT\(\*\)::int AS total, COALESCE\(SUM\(m\.nombre_colis\),0\)::int AS colis/i.test(sql)) {
      const rows = filterMarchandises(sql, params);
      return {
        rows: [
          {
            total: rows.length,
            colis: rows.reduce((s, m) => s + Number(m.nombre_colis || 0), 0),
            town: rows.reduce((s, m) => s + Number(m.town || 0), 0),
            poids: rows.reduce((s, m) => s + Number(m.poids_kg || 0), 0),
            montant: rows.reduce((s, m) => s + Number(m.montant || 0), 0),
          },
        ],
      };
    }
    if (/FROM marchandises m/i.test(sql) && /COALESCE\(SUM\(m\.nombre_colis\),0\)::int AS colis/i.test(sql)) {
      const rows = filterMarchandises(sql, params);
      if (/MIN\(m\.date\) AS debut/i.test(sql)) {
        const dates = rows.map((m) => m.date).sort();
        return {
          rows: [
            {
              expeditions: rows.length,
              colis: rows.reduce((s, m) => s + Number(m.nombre_colis || 0), 0),
              town: rows.reduce((s, m) => s + Number(m.town || 0), 0),
              poids: rows.reduce((s, m) => s + Number(m.poids_kg || 0), 0),
              montant: rows.reduce((s, m) => s + Number(m.montant || 0), 0),
              debut: dates[0] || null,
              fin: dates[dates.length - 1] || null,
            },
          ],
        };
      }
      if (/AS periode,/i.test(sql)) {
        const fmt = extractFormat(sql);
        const groups = new Map();
        for (const m of rows.map(joinMarchandise)) {
          const periode = fmtDate(m.date, fmt);
          const client = String(m.client || "").trim() || "Sans client";
          const depart = m.gare_depart_nom || "Inconnu";
          const arrivee = m.gare_arrivee_nom || "Inconnu";
          const zone = m.zone == null ? "Sans zone" : "Zone " + m.zone;
          const type = String(m.type_marchandise || "").trim() || "Non précisé";
          const designation = String(m.nature || "").trim() || "Non précisée";
          const key = [periode, client, depart, arrivee, zone, type, designation].join("|");
          if (!groups.has(key)) {
            groups.set(key, {
              periode, client, depart, arrivee, zone, type, designation,
              expeditions: 0, colis: 0, town: 0, poids: 0, montant: 0,
            });
          }
          const g = groups.get(key);
          g.expeditions += 1;
          g.colis += Number(m.nombre_colis || 0);
          g.town += Number(m.town || 0);
          g.poids += Number(m.poids_kg || 0);
          g.montant += Number(m.montant || 0);
        }
        return { rows: Array.from(groups.values()) };
      }
      if (/AS type,/i.test(sql)) {
        const groups = new Map();
        for (const m of rows.map(joinMarchandise)) {
          const date = fmtDate(m.date);
          const depart = m.gare_depart_nom || "Inconnu";
          const arrivee = m.gare_arrivee_nom || "Inconnu";
          const zone = m.zone;
          const type = m.type_marchandise || "Non précisé";
          const key = [date, depart, arrivee, zone, type].join("|");
          if (!groups.has(key)) {
            groups.set(key, { date, depart, arrivee, zone, type, colis: 0, town: 0, poids: 0, montant: 0 });
          }
          const g = groups.get(key);
          g.colis += Number(m.nombre_colis || 0);
          g.town += Number(m.town || 0);
          g.poids += Number(m.poids_kg || 0);
          g.montant += Number(m.montant || 0);
        }
        return { rows: Array.from(groups.values()) };
      }
      return {
        rows: [
          {
            expeditions: rows.length,
            colis: rows.reduce((s, m) => s + Number(m.nombre_colis || 0), 0),
            town: rows.reduce((s, m) => s + Number(m.town || 0), 0),
            poids: rows.reduce((s, m) => s + Number(m.poids_kg || 0), 0),
            montant: rows.reduce((s, m) => s + Number(m.montant || 0), 0),
          },
        ],
      };
    }
    if (/^SELECT COUNT\(\*\)::int AS n, COUNT\(DISTINCT m\.gare_depart_id\)::int AS gares FROM marchandises m/i.test(sql)) {
      const rows = filterMarchandises(sql, params);
      return { rows: [{ n: rows.length, gares: new Set(rows.map((m) => m.gare_depart_id).filter(Boolean)).size }] };
    }

    // ---------- CLIENTS ----------
    if (/^SELECT \* FROM clients ORDER BY nom$/i.test(sql)) {
      return { rows: state.clients.slice().sort((a, b) => a.nom.localeCompare(b.nom)) };
    }
    if (/^INSERT INTO clients/i.test(sql)) {
      const c = { id: seq.clients++, nom: params[0], date_naissance: params[1] || null, created_at: new Date().toISOString() };
      state.clients.push(c);
      return { rows: [c] };
    }
    if (/^UPDATE clients SET/i.test(sql)) {
      const c = state.clients.find((x) => x.id === Number(params[2]));
      if (c) { c.nom = params[0]; c.date_naissance = params[1] || null; }
      return { rows: c ? [c] : [] };
    }
    if (/^DELETE FROM clients WHERE id=\$1$/i.test(sql)) {
      state.clients = state.clients.filter((c) => c.id !== Number(params[0]));
      return { rows: [] };
    }

    console.warn("[AI Studio Mock DB] Unhandled SQL query:", sql);
    return { rows: [], rowCount: 0 };
  }

  return {
    query,
    connect: async () => ({
      query,
      release: () => {},
    }),
  };
}

module.exports = { createMockPool };
