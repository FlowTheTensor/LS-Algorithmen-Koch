// =============================================================================
//  speicher.js – Ansicht „C++“ mit Ablauf und Werten
// =============================================================================
//  C++-Code mit zwei Pfeilen (gelb = gerade ausgeführt, rot = als Nächstes).
//  Wie im Editor des Code-Labors stehen die Variablen mit ihren Werten direkt
//  in der Zeile ihrer Deklaration; Parameter in der Kopfzeile der Funktion.
//  Lokale Variablen erscheinen nur, solange die Funktion läuft. Ein
//  Referenzparameter (int&) hat keinen eigenen Speicher: seine Karte zeigt,
//  für welche Variable von main() er ein anderer Name ist, und deren Wert.
//  „?“ = deklariert, aber noch kein Wert. Unten die Ausgabe (cout).
// =============================================================================

// Momentaufnahme aller Variablen (für die Markierung geänderter Werte)
function speicherBild(z) {
  const kopie = (vars) => {
    const out = {};
    for (const n of Object.keys(vars)) {
      out[n] = Array.isArray(vars[n]) ? vars[n].slice() : vars[n];
    }
    return out;
  };
  return [{ name: "main", vars: kopie(z.vars) }].concat(z.rahmen.map((r) => ({ name: r.name, vars: kopie(r.vars) })));
}

// Zu welcher Codezeile gehört ein Schritt des Interpreters?
function codeZeileVon(zeilen, schritt) {
  if (!schritt) {
    return -1;
  }
  if (schritt.ende) {
    const i = zeilen.findIndex((zl) => zl.knoten === schritt.knoten && zl.teil === "ende");
    if (i >= 0) {
      return i;
    }
  }
  return zeilen.findIndex((zl) => zl.knoten === schritt.knoten);
}

// Welcher Schritt kommt als Nächstes? Ein zweiter, unsichtbarer Lauf mit
// denselben Eingaben wird bis dorthin vorgespult (die Programme sind klein).
let vorschauCache = { lauf: null, nr: -1, wert: null };
function naechsterSchritt() {
  if (!lauf || lauf.fertig) {
    return null;
  }
  if (vorschauCache.lauf === lauf && vorschauCache.nr === lauf.nr) {
    return vorschauCache.wert;
  }
  let wert = null;
  try {
    const z = neuerZustand(lauf.eingabe, lauf.kuecheNeu ? lauf.kuecheNeu() : kuecheLeer());
    const gen = fuehreAus(lauf.prog, z);
    for (let i = 0; i <= lauf.nr; i++) {
      const r = gen.next();
      if (r.done) {
        wert = { ende: true };
        break;
      }
      wert = r.value;
    }
  } catch (e) {
    wert = null;
  }
  vorschauCache = { lauf, nr: lauf.nr, wert };
  return wert;
}

// -----------------------------------------------------------------------------
// Zeichnen: C++ mit Zeilenpfeilen und Werten an der Deklaration (wie im Editor)
// -----------------------------------------------------------------------------
const DEKL_TYPEN = "int|long|short|double|float|bool|char|string|vector<[^>]+>";

// Zu jeder Variablen die Zeile, in der sie deklariert wird: main()-Variablen und
// lokale Variablen über die Markierung dekl, Parameter in der Definitionszeile
// der Funktion, Schleifenvariablen im for-Kopf.
function deklarationsZeilen(zeilen, prog) {
  const main = {};
  const funk = {};
  let bereich = null;
  zeilen.forEach((zl, i) => {
    if (zl.funktion) {
      bereich = zl.funktion;
      if (zl.funktion !== "main") {
        funk[bereich] = funk[bereich] || {};
        const f = (prog.funktionen || []).find((x) => x.name === bereich);
        for (const p of (f && f.params) || []) {
          funk[bereich][p.name] = { zeile: i, typ: p.ref ? `${p.typ}&` : p.typ, param: true, ref: !!p.ref };
        }
      }
      return;
    }
    if (!bereich) {
      return;
    }
    const ziel = bereich === "main" ? main : (funk[bereich] = funk[bereich] || {});
    if (zl.dekl && !ziel[zl.dekl]) {
      const m = zl.text.trim().match(new RegExp(`^(${DEKL_TYPEN})\\s`));
      const feld = zl.text.match(/\[(\d+)\];\s*$/);
      ziel[zl.dekl] = { zeile: i, typ: (m ? m[1] : "int") + (feld ? `[${feld[1]}]` : "") };
      return;
    }
    const m = zl.text.match(new RegExp(`\\b(${DEKL_TYPEN})\\s+([A-Za-z_]\\w*)\\s*[=;:]`));
    if (m && !ziel[m[2]]) {
      ziel[m[2]] = { zeile: i, typ: m[1] };
    }
  });
  return { main, funk };
}

function zeichneCppWerte(prog, b) {
  const zeilen = cppZeilen(prog);
  const abgedeckt = modus === "pruefung" && !aufloesung;
  const zeilenH = 22;
  const ausH = 86;
  const faktor = Math.min(1, (b.h - ausH - 44) / (zeilen.length * zeilenH));

  let gerade = -1;
  let naechste = -1;
  if (lauf && !abgedeckt) {
    gerade = lauf.fehler ? -1 : codeZeileVon(zeilen, lauf.letzter);
    const n = naechsterSchritt();
    if (n && n.ende) {
      naechste = zeilen.findIndex((zl) => zl.text.trim() === "return 0;");
    } else if (n) {
      naechste = codeZeileVon(zeilen, n);
    }
    if (lauf.fertig && !lauf.fehler) {
      gerade = zeilen.findIndex((zl) => zl.text.trim() === "return 0;");
    }
  }

  // Karten je Zeile sammeln: Variablen von main() und der gerade laufenden Funktionen
  const karten = new Map();
  const dazu = (i, karte) => {
    if (!karten.has(i)) {
      karten.set(i, []);
    }
    karten.get(i).push(karte);
  };
  if (lauf && !abgedeckt) {
    const z = lauf.z;
    const d = deklarationsZeilen(zeilen, prog);
    const vorher = lauf.vorher || [];
    const altMain = vorher[0] ? vorher[0].vars : null;
    const geaendert = (alt, n, w) => !!alt && w !== undefined && JSON.stringify(alt[n]) !== JSON.stringify(w);
    for (const [n, info] of Object.entries(d.main)) {
      const da = Object.prototype.hasOwnProperty.call(z.vars, n);
      dazu(info.zeile, { typ: info.typ, name: n, wert: da ? z.vars[n] : undefined, geaendert: da && geaendert(altMain, n, z.vars[n]) });
    }
    z.rahmen.forEach((r, ri) => {
      const infos = d.funk[r.name] || {};
      const alt = vorher[ri + 1] && vorher[ri + 1].name === r.name ? vorher[ri + 1].vars : null;
      for (const [n, info] of Object.entries(infos)) {
        if (info.ref && r.refs && r.refs[n]) {
          // Referenz: keine eigene Speicherstelle, sondern ein anderer Name für die Variable in main()
          const zielName = r.refs[n];
          dazu(info.zeile, { typ: info.typ, name: n, ref: zielName, wert: z.vars[zielName], geaendert: geaendert(altMain, zielName, z.vars[zielName]) });
          continue;
        }
        const da = Object.prototype.hasOwnProperty.call(r.vars, n);
        dazu(info.zeile, { typ: info.typ, name: n, wert: da ? r.vars[n] : undefined, lokal: true, geaendert: da && geaendert(alt, n, r.vars[n]) });
      }
    });
  }
  // Ergebnis der Bedingung in der Zeile der Verzweigung bzw. Schleife
  let bedingung = null;
  if (lauf && !abgedeckt && !lauf.fehler && lauf.letzter && typeof lauf.letzter.zweig === "boolean" && lauf.letzter.knoten && lauf.letzter.knoten.bed) {
    bedingung = { zeile: gerade, text: `${lauf.letzter.knoten.bed} → ${lauf.letzter.zweig ? "true" : "false"}`, wahr: lauf.letzter.zweig };
  }

  push();
  translate(b.x, b.y);
  scale(faktor);
  const breite = b.w / faktor;
  textFont(MONO);
  textSize(13.5);
  const codeBreite = Math.max(...zeilen.map((zl) => textWidth(zl.text))) + 60;
  const kartenX = Math.min(Math.max(codeBreite + 24, breite * 0.52), breite - 260);
  for (let i = 0; i < zeilen.length; i++) {
    const zl = zeilen[i];
    const y = i * zeilenH;
    noStroke();
    if (i === gerade) {
      fill(...hell(FARBE.senf, 0.62));
      rect(34, y - 2, breite - 34, zeilenH, 3);
    }
    fill(...FARBE.blass);
    textFont(MONO);
    textSize(12);
    textAlign(RIGHT, TOP);
    text(String(i + 1), 50, y + 2);
    fill(...codeFarbe(zl.text));
    textAlign(LEFT, TOP);
    textSize(13.5);
    text(zl.text, 60, y + 1);
  }
  // Karten zeilenweise setzen; was rechts nicht mehr passt, rutscht in die nächste Zeile
  let uebertrag = [];
  for (let i = 0; i < zeilen.length || uebertrag.length; i++) {
    const y = i * zeilenH;
    let kx = kartenX;
    if (bedingung && bedingung.zeile === i) {
      kx += zeichneBedingungsKarte(kx, y, bedingung) + 8;
    }
    const liste = uebertrag.concat(karten.get(i) || []);
    uebertrag = [];
    liste.forEach((k, j) => {
      const w = wertKartenBreite(k, breite - 4 - kx);
      if (j > 0 && kx + w > breite - 4 && i < zeilen.length + 3) {
        uebertrag = liste.slice(j);
        liste.length = j;
        return;
      }
      kx += zeichneWertKarte(kx, y, k, false, breite - 4 - kx) + 8;
    });
    if (i > zeilen.length + 3) {
      break;
    }
  }
  if (gerade >= 0) {
    zeilenPfeil(2, gerade * zeilenH + zeilenH / 2 - 1, FARBE.senf, gerade === naechste);
  }
  if (naechste >= 0 && naechste !== gerade) {
    zeilenPfeil(2, naechste * zeilenH + zeilenH / 2 - 1, FARBE.akzent, false);
  }
  pop();

  // Legende und Ausgabe
  let y = b.y + zeilen.length * zeilenH * faktor + 10;
  textFont(SCHRIFT);
  textSize(12);
  textAlign(LEFT, CENTER);
  zeilenPfeil(b.x + 2, y + 7, FARBE.senf, false);
  fill(...FARBE.grau);
  noStroke();
  text("gerade ausgeführt", b.x + 30, y + 7);
  zeilenPfeil(b.x + 156, y + 7, FARBE.akzent, false);
  fill(...FARBE.grau);
  noStroke();
  text("als Nächstes", b.x + 184, y + 7);
  fill(...hell(FARBE.senf, 0.55));
  rect(b.x + 290, y, 22, 14, 3);
  fill(...FARBE.grau);
  text("Wert gerade geändert   ·   blau = lokal   ·   & = Referenz (anderer Name für eine Variable von main)", b.x + 318, y + 7);
  y += 26;
  if (abgedeckt) {
    absatz("Die Werte sind abgedeckt: Rechne das Programm selbst auf Papier durch. Nach deiner Antwort kannst du die Auflösung ansehen.", b.x, y, b.w, 13, FARBE.grau);
    return;
  }
  const h = Math.min(ausH, b.y + b.h - y);
  fill(...FARBE.dunkelFlaeche);
  rect(b.x, y, b.w, h, 6);
  const cout = (lauf && lauf.z.cout) || [];
  fill(...(dunkelModus ? FARBE.text : FARBE.textInvers));
  textFont(MONO);
  textSize(13);
  textAlign(LEFT, TOP);
  const maxZ = Math.max(1, Math.floor((h - 14) / 18));
  cout.slice(-maxZ).forEach((zl, i) => text(kuerze(zl, b.w - 20), b.x + 10, y + 7 + i * 18));
  if (!cout.length) {
    fill(...FARBE.blass);
    textFont(SCHRIFT);
    textSize(12);
    text("Ausgabe (cout) – noch leer", b.x + 10, y + 7);
  }
}

function wertKartenBreite(k, maxB) {
  push();
  const w = zeichneWertKarte(0, 0, k, true, maxB);
  pop();
  return w;
}

// Wertkarte wie im Editor: Typ, Name, Wert (Listen: die ersten Elemente)
function zeichneWertKarte(x, y, k, nurMessen, maxB) {
  textFont(MONO);
  textSize(11);
  const typB = textWidth(k.typ) + 10;
  textSize(12);
  textStyle(BOLD);
  const nameB = textWidth(k.name) + 10;
  textStyle(NORMAL);
  let anzahl = Array.isArray(k.wert) ? Math.min(/\[\d+\]$/.test(k.typ) ? 8 : 4, k.wert.length) : 1;
  let werte;
  let zellenB;
  let breite;
  for (;;) {
    werte = Array.isArray(k.wert) ? k.wert.slice(0, anzahl).map(wertText).concat(k.wert.length > anzahl ? ["…"] : []) : [k.wert === undefined ? "?" : wertText(k.wert)];
    if (k.ref) {
      werte.unshift(`→ ${k.ref}`);
    }
    zellenB = werte.map((w) => textWidth(w) + (Array.isArray(k.wert) ? 8 : 14));
    breite = typB + nameB + zellenB.reduce((s, w) => s + w + 3, 0) + 6;
    if (!maxB || breite <= maxB || !Array.isArray(k.wert) || anzahl <= 1) {
      break;
    }
    anzahl--;
  }
  if (nurMessen) {
    return breite;
  }
  const h = 18;
  const farbeName = k.lokal || k.ref ? FARBE.blau : FARBE.text;
  stroke(...(k.geaendert ? FARBE.senf : FARBE.linie));
  strokeWeight(1);
  fill(...(k.geaendert ? hell(FARBE.senf, 0.72) : FARBE.flaeche));
  rect(x, y, breite, h, 5);
  noStroke();
  fill(...FARBE.blass);
  textFont(MONO);
  textSize(11);
  textAlign(LEFT, CENTER);
  text(k.typ, x + 6, y + h / 2);
  fill(...farbeName);
  textSize(12);
  textStyle(BOLD);
  text(k.name, x + typB + 2, y + h / 2);
  textStyle(NORMAL);
  let zx = x + typB + nameB;
  werte.forEach((w, i) => {
    const istRef = k.ref && i === 0;
    fill(...(istRef ? hell(FARBE.blau, 0.88) : FARBE.papier));
    rect(zx, y + 2, zellenB[i], h - 4, 3);
    fill(...(istRef ? FARBE.blau : w === "?" ? FARBE.blass : FARBE.text));
    textAlign(CENTER, CENTER);
    text(w, zx + zellenB[i] / 2, y + h / 2);
    zx += zellenB[i] + 3;
  });
  return breite;
}

function zeichneBedingungsKarte(x, y, bed) {
  textFont(MONO);
  textSize(12);
  const breite = textWidth(bed.text) + 14;
  const farbe = bed.wahr ? FARBE.gruen : FARBE.akzent;
  stroke(...farbe);
  strokeWeight(1);
  fill(...hell(farbe, 0.88));
  rect(x, y, breite, 18, 5);
  noStroke();
  fill(...farbe);
  textAlign(LEFT, CENTER);
  text(bed.text, x + 7, y + 9);
  return breite;
}

// Pfeil links neben der Codezeile (wie bei Python Tutor)
function zeilenPfeil(x, cy, farbe, doppelt) {
  noStroke();
  fill(...farbe);
  rect(x, cy - 3, 14, 6, 1);
  triangle(x + 13, cy - 8, x + 24, cy, x + 13, cy + 8);
  if (doppelt) {
    // gleiche Zeile ist gerade dran und als Nächstes wieder (z. B. Schleifenkopf)
    fill(...FARBE.akzent);
    circle(x + 4, cy, 6);
  }
}

// Ein Rahmen (Frame) auf dem Stack; gibt die Höhe zurück
