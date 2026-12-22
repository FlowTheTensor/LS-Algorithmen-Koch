// =============================================================================
//  speicher.js – Ansicht „C++ · Speicher“
// =============================================================================
//  Oben der C++-Code mit zwei Pfeilen:
//    gelb  = diese Zeile wurde gerade ausgeführt
//    rot   = diese Zeile ist als Nächstes dran
//  Unten der Speicher während des Programmlaufs:
//    Stack  – ein Rahmen (Frame) für main() und einer für jede gerade laufende
//             Funktion mit ihren Parametern und lokalen Variablen
//    cout   – was das Programm bisher auf dem Bildschirm ausgegeben hat
//  Variablen, die schon deklariert sind, aber noch keinen Wert haben, stehen
//  mit „?“ im Speicher (nicht initialisiert).
//
//  Die Idee folgt Werkzeugen wie Python Tutor (pythontutor.com), ist aber eine
//  eigene Umsetzung auf Grundlage des Interpreters in interpreter.js.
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

// Rahmen (Frames) für die Darstellung: main() und alle laufenden Funktionen
function speicherRahmen(prog, z) {
  const liste = [];
  const mitExtras = (namen, vars, typen) => {
    const out = namen.slice();
    for (const n of Object.keys(vars)) {
      if (!out.some((v) => v.name === n)) {
        out.push({ name: n, typ: (typen && typen[n]) || "int" });
      }
    }
    return out;
  };
  liste.push({
    titel: "main()",
    name: "main",
    vars: z.vars,
    variablen: mitExtras(deklarationen(prog.haupt), z.vars, z.typen),
  });
  for (const r of z.rahmen) {
    const f = (prog.funktionen || []).find((x) => x.name === r.name);
    const params = f ? f.params.map((p) => ({ name: p.name, typ: p.ref ? `${p.typ}&` : p.typ, param: true })) : [];
    const lokal = f ? deklarationen(f.rumpf).filter((d) => !params.some((p) => p.name === d.name)) : [];
    const vars = Object.assign({}, r.vars);
    for (const n of Object.keys(r.refs || {})) {
      vars[n] = { __ref: r.refs[n] };
    }
    liste.push({
      titel: `${r.name}(${params.map((p) => p.name).join(", ")})`,
      name: r.name,
      vars,
      variablen: mitExtras(params.concat(lokal), r.vars, r.typen),
    });
  }
  return liste;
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
// Zeichnen
// -----------------------------------------------------------------------------
function zeichneSpeicherAnsicht(prog, b) {
  const zeilen = cppZeilen(prog);
  const abgedeckt = modus === "pruefung" && !aufloesung;

  // --- Code mit Pfeilen --------------------------------------------------------
  const zeilenH = 20;
  const codeHMax = Math.round(b.h * 0.54);
  const faktor = Math.min(1, codeHMax / (zeilen.length * zeilenH));
  const codeH = zeilen.length * zeilenH * faktor;

  let gerade = -1;
  let naechste = -1;
  if (lauf && !abgedeckt) {
    gerade = lauf.fehler ? -1 : codeZeileVon(zeilen, lauf.letzter);
    const n = naechsterSchritt();
    if (n && n.ende) {
      // Programm ist durch: als Nächstes kommt „return 0;“ in main()
      naechste = zeilen.findIndex((zl) => zl.text.trim() === "return 0;");
    } else if (n) {
      naechste = codeZeileVon(zeilen, n);
    }
    if (lauf.fertig && !lauf.fehler) {
      gerade = zeilen.findIndex((zl) => zl.text.trim() === "return 0;");
    }
  }

  push();
  translate(b.x, b.y);
  scale(faktor);
  const breite = b.w / faktor;
  for (let i = 0; i < zeilen.length; i++) {
    const zl = zeilen[i];
    const y = i * zeilenH;
    noStroke();
    if (i === gerade) {
      fill(...hell(FARBE.senf, 0.62));
      rect(34, y - 2, breite - 34, zeilenH, 3);
    } else if (zl.dekl) {
      fill(...hell(FARBE.blau, 0.9));
      rect(34, y - 2, breite - 34, zeilenH, 3);
    }
    fill(...FARBE.blass);
    textFont(MONO);
    textSize(12);
    textAlign(RIGHT, TOP);
    text(String(i + 1), 50, y + 1);
    fill(...codeFarbe(zl.text));
    textAlign(LEFT, TOP);
    textSize(13.5);
    text(zl.text, 60, y);
  }
  if (gerade >= 0) {
    zeilenPfeil(2, gerade * zeilenH + zeilenH / 2 - 1, FARBE.senf, gerade === naechste);
  }
  if (naechste >= 0 && naechste !== gerade) {
    zeilenPfeil(2, naechste * zeilenH + zeilenH / 2 - 1, FARBE.akzent, false);
  }
  pop();

  // Legende der Pfeile
  let y = b.y + codeH + 8;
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
  fill(...hell(FARBE.blau, 0.9));
  rect(b.x + 290, y, 22, 14, 3);
  fill(...FARBE.grau);
  text("Deklaration (zu Beginn)", b.x + 318, y + 7);
  y += 24;

  // Trennlinie
  stroke(...FARBE.linie);
  strokeWeight(1);
  line(b.x, y, b.x + b.w, y);
  noStroke();
  y += 10;

  const speicherH = b.y + b.h - y;
  if (abgedeckt) {
    absatz("Der Speicher ist abgedeckt: Rechne das Programm selbst auf Papier durch. Nach deiner Antwort kannst du die Auflösung ansehen.", b.x + 10, y + 20, b.w - 20, 14, FARBE.grau);
    return;
  }
  if (!lauf) {
    return;
  }

  // --- Stack (links) und Ausgabe (rechts) ---------------------------------------
  const stackB = Math.round(b.w * 0.64);
  const ausX = b.x + stackB + 16;
  const ausB = b.w - stackB - 16;

  ueberschrift("Stack · Speicher der Variablen", b.x, y);
  ueberschrift("Ausgabe (cout)", ausX, y);
  y += 22;

  const rahmen = speicherRahmen(lauf.prog, lauf.z);
  const vorher = lauf.vorher;
  let ry = y;
  rahmen.forEach((r, ri) => {
    const aktivR = ri === rahmen.length - 1;
    const alt = vorher && vorher[ri] && vorher[ri].name === r.name ? vorher[ri].vars : null;
    ry += zeichneRahmen(r, b.x, ry, stackB, aktivR, alt, ri < rahmen.length - 1 ? rahmen[ri + 1].name : null) + 10;
  });
  if (ry > b.y + b.h) {
    // zu viele Rahmen – passiert bei den Rezepten nicht, nur zur Sicherheit
    fill(...FARBE.blass);
    textSize(11);
    text("…", b.x, b.y + b.h - 6);
  }

  // Ausgabe-Fenster
  const ausH = Math.min(speicherH - 120, 150);
  fill(...FARBE.dunkelFlaeche);
  rect(ausX, y, ausB, ausH, 6);
  const cout = lauf.z.cout || [];
  fill(...(dunkelModus ? FARBE.text : FARBE.textInvers));
  textFont(MONO);
  textSize(13);
  textAlign(LEFT, TOP);
  const maxZ = Math.floor((ausH - 16) / 18);
  cout.slice(-maxZ).forEach((zl, i) => text(kuerze(zl, ausB - 20), ausX + 10, y + 8 + i * 18));
  if (!cout.length) {
    fill(...FARBE.blass);
    textFont(SCHRIFT);
    textSize(12);
    text("(noch keine Ausgabe)", ausX + 10, y + 8);
  }

  // Erklärung
  absatz(
    "? = deklariert, aber noch kein Wert (nicht initialisiert). Gelb hinterlegt = Wert hat sich gerade geändert. Ein Funktionsaufruf legt einen neuen Rahmen auf den Stack; nach return verschwindet er samt lokalen Variablen.",
    ausX,
    y + ausH + 10,
    ausB,
    11,
    FARBE.blass
  );
}

function ueberschrift(txt, x, y) {
  noStroke();
  fill(...FARBE.grau);
  textFont(SCHRIFT);
  textStyle(BOLD);
  textSize(12);
  textAlign(LEFT, TOP);
  text(txt, x, y);
  textStyle(NORMAL);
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
function zeichneRahmen(r, x, y, w, aktivR, alt, wartetAuf) {
  const kopfH = 24;
  const zeileH = 24;
  const listeH = zeileH + 42;
  const hoehe =
    kopfH +
    8 +
    r.variablen.reduce((s, v) => s + (Array.isArray(r.vars[v.name]) ? listeH : zeileH), 0) +
    (r.variablen.length ? 0 : zeileH);

  // Kasten
  stroke(...(aktivR ? FARBE.blau : FARBE.linie));
  strokeWeight(aktivR ? 2 : 1);
  fill(...(aktivR ? FARBE.flaeche : FARBE.flaeche2));
  rect(x, y, w, hoehe, 6);
  noStroke();
  fill(...(aktivR ? hell(FARBE.blau, 0.85) : FARBE.flaeche2));
  rect(x + 1, y + 1, w - 2, kopfH - 1, 5, 5, 0, 0);
  fill(...(aktivR ? FARBE.blau : FARBE.blass));
  textFont(MONO);
  textStyle(BOLD);
  textSize(13);
  textAlign(LEFT, CENTER);
  text(r.titel, x + 10, y + kopfH / 2);
  textStyle(NORMAL);
  textFont(SCHRIFT);
  textSize(11);
  textAlign(RIGHT, CENTER);
  text(aktivR ? "läuft gerade" : `wartet auf ${wartetAuf}()`, x + w - 10, y + kopfH / 2);

  let zy = y + kopfH + 6;
  if (!r.variablen.length) {
    fill(...FARBE.blass);
    textAlign(LEFT, CENTER);
    text("(keine Variablen)", x + 12, zy + zeileH / 2);
    return hoehe;
  }
  // Spaltenbreiten nach dem längsten Typ und Namen
  textFont(MONO);
  textSize(11);
  const typB = Math.max(...r.variablen.map((v) => (Array.isArray(r.vars[v.name]) ? 0 : textWidth(v.typ))), 40) + 14;
  textSize(13);
  textStyle(BOLD);
  const nameB = Math.max(...r.variablen.map((v) => (Array.isArray(r.vars[v.name]) ? 0 : textWidth(v.name))), 40) + 18;
  textStyle(NORMAL);
  for (const v of r.variablen) {
    const vorhanden = Object.prototype.hasOwnProperty.call(r.vars, v.name);
    const wert = r.vars[v.name];
    const geaendert = alt && wertText(alt[v.name]) !== wertText(wert) && vorhanden;
    const liste = Array.isArray(wert);
    // Typ und Name
    fill(...FARBE.blass);
    textFont(MONO);
    textSize(11);
    textAlign(LEFT, CENTER);
    text(v.typ, x + 12, zy + zeileH / 2);
    const nameX = liste ? x + 12 + textWidth(v.typ) + 10 : x + 12 + typB;
    fill(...(aktivR ? FARBE.text : FARBE.grau));
    textSize(13);
    textStyle(BOLD);
    text(v.name, nameX, zy + zeileH / 2);
    textStyle(NORMAL);
    if (v.param) {
      fill(...FARBE.blass);
      textFont(SCHRIFT);
      textSize(11);
      textAlign(RIGHT, CENTER);
      text("Parameter", x + w - 12, zy + zeileH / 2);
    }
    const wx = x + 12 + typB + nameB;
    const wb = w - (wx - x) - 12;
    if (liste) {
      zeichneListe(wert, alt ? alt[v.name] : null, x + 12, zy + zeileH - 2, w - 24, aktivR);
      zy += listeH;
    } else {
      // Wertkästchen
      if (geaendert) {
        fill(...hell(FARBE.senf, 0.62));
      } else {
        fill(...FARBE.flaeche);
      }
      stroke(...FARBE.linie);
      strokeWeight(1);
      if (!vorhanden) {
        drawingContext.setLineDash([4, 3]);
      }
      textFont(MONO);
      textSize(13);
      const kb = Math.min(wb, Math.max(54, textWidth(wertText(wert)) + 30));
      rect(wx, zy + 2, kb, zeileH - 4, 3);
      drawingContext.setLineDash([]);
      noStroke();
      fill(...(!vorhanden ? FARBE.blass : aktivR ? FARBE.text : FARBE.grau));
      textFont(MONO);
      textSize(13);
      textStyle(geaendert ? BOLD : NORMAL);
      textAlign(LEFT, CENTER);
      text(vorhanden ? kuerze(wertText(wert), kb - 12) : "?", wx + 8, zy + zeileH / 2);
      textStyle(NORMAL);
      zy += zeileH;
    }
  }
  return hoehe;
}

// Liste (vector) als Reihe von Kästchen mit Index darüber
function zeichneListe(liste, alt, x, y, b, aktivR) {
  if (!liste.length) {
    fill(...FARBE.blass);
    textFont(SCHRIFT);
    textSize(11);
    textAlign(LEFT, CENTER);
    text("(leer)", x, y + 18);
    return;
  }
  textFont(MONO);
  textSize(12);
  const breiteste = Math.max(...liste.map((w) => textWidth(wertText(w)))) + 14;
  const zb = Math.min(Math.max(34, breiteste), b / liste.length);
  liste.forEach((w, i) => {
    const zx = x + i * zb;
    const geaendert = alt && wertText(alt[i]) !== wertText(w);
    noStroke();
    fill(...FARBE.blass);
    textSize(9);
    textAlign(CENTER, TOP);
    text(String(i), zx + zb / 2, y);
    stroke(...FARBE.linie);
    strokeWeight(1);
    fill(...(geaendert ? hell(FARBE.senf, 0.62) : FARBE.flaeche));
    rect(zx, y + 12, zb, 24);
    noStroke();
    fill(...(aktivR ? FARBE.text : FARBE.grau));
    textSize(12);
    textAlign(CENTER, CENTER);
    text(kuerze(wertText(w), zb - 6), zx + zb / 2, y + 24);
  });
}
