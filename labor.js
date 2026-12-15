// =============================================================================
//  labor.js – Modus „Code-Labor“: eigener C++-Code Schritt für Schritt
// =============================================================================
//  Links:  Aufgabe (Skript S. 31–32) und Editor für den Quellcode, Eingabe (cin)
//  Mitte:  der ausgeführte Code mit Pfeilen (gelb = gerade ausgeführt,
//          rot = als Nächstes) und darunter der Speicher (Stack-Rahmen)
//  Rechts: Steuerung (Schritt vor/zurück), Konsole, Prüfung und Hinweise
//  Ausführung: labor-interpreter.js (CppLauf), Aufgaben: labor-aufgaben.js
// =============================================================================

const P_L_AUFGABE = { x: 24, y: 84, w: 620, h: 196, titel: "Aufgabe" };
const P_L_CODE = { x: 24, y: 296, w: 620, h: 588, titel: "Quellcode (C++)" };
const P_L_ABLAUF = { x: 660, y: 84, w: 600, h: 800, titel: "Ablauf · Speicher" };
const P_L_KONSOLE = { x: 1276, y: 84, w: 300, h: 560, titel: "Konsole" };
const P_L_PRUEF = { x: 1276, y: 660, w: 300, h: 224, titel: "Prüfung" };

const LABOR_SPEICHER = "algokoch-labor-";
const LABOR_TEMPO = 450; // ms pro Schritt beim Abspielen

const labor = {
  aufgabe: 0, // Index in LABOR_AUFGABEN
  lauf: null, // CppLauf mit Aufzeichnung
  schritt: 0, // angezeigter Schritt
  auto: false,
  letzterAuto: 0,
  geaendert: false, // Editor seit dem letzten Lauf geändert
  pruefung: null, // {tests, i, lauf, ergebnisse, fertig}
};

function laborAufgabe() {
  return LABOR_AUFGABEN[labor.aufgabe];
}

// -----------------------------------------------------------------------------
// Bedienelemente
// -----------------------------------------------------------------------------
function erstelleLaborUi() {
  // Aufgabenauswahl in der Leiste unter der Kopfzeile
  ui.lAufgabe = platziere(createSelect(), 196, 63, 520, "leiste");
  LABOR_AUFGABEN.forEach((a, i) => ui.lAufgabe.option(`${a.seite ? a.seite + " · " : ""}${a.titel}`, String(i)));
  ui.lAufgabe.changed(() => {
    laborAufgabeWechseln(parseInt(ui.lAufgabe.value(), 10));
    ui.lAufgabe.elt.blur();
  });

  // Editor mit Zeilennummern
  ui.lNummern = platziere(createDiv(""), 36, 338, 40, "nummern");
  ui.lNummern._pos.h = 430;
  ui.lEditor = platziere(createElement("textarea"), 76, 338, 552, "editor");
  ui.lEditor._pos.h = 430;
  ui.lEditor.attribute("spellcheck", "false");
  ui.lEditor.attribute("autocomplete", "off");
  ui.lEditor.attribute("aria-label", "C++-Quellcode");
  ui.lEditor.elt.addEventListener("input", () => {
    labor.geaendert = true;
    laborNummern();
    laborSpeichern();
  });
  ui.lEditor.elt.addEventListener("scroll", () => {
    ui.lNummern.elt.scrollTop = ui.lEditor.elt.scrollTop;
  });
  ui.lEditor.elt.addEventListener("keydown", laborEditorTaste);

  ui.lEingabe = platziere(createInput(""), 196, 784, 432, "feld");
  ui.lEingabe.attribute("placeholder", "Werte für cin, z. B. 21 14");
  ui.lEingabe.attribute("autocomplete", "off");
  ui.lEingabe.elt.addEventListener("input", laborSpeichern);
  ui.lEingabe.elt.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      laborStarten();
    }
  });

  ui.lStart = platziere(createButton("▶ Ausführen (Strg+Enter)"), 40, 832, 230, "primaer");
  ui.lStart.mousePressed(() => {
    laborStarten();
    ui.lStart.elt.blur();
  });
  ui.lPruefen = platziere(createButton("✓ Prüfen"), 282, 832, 130, "dunkel");
  ui.lPruefen.mousePressed(() => {
    laborPruefen();
    ui.lPruefen.elt.blur();
  });
  ui.lVorlage = platziere(createButton("↺ Vorlage"), 424, 834, 104, "klein");
  ui.lVorlage.attribute("title", "Editor leeren und mit dem Grundgerüst neu beginnen");
  ui.lVorlage.mousePressed(() => {
    if (window.confirm("Deinen Code für diese Aufgabe löschen und mit der Vorlage neu beginnen?")) {
      ui.lEditor.value(LABOR_VORLAGE);
      labor.geaendert = true;
      laborNummern();
      laborSpeichern();
    }
    ui.lVorlage.elt.blur();
  });

  // Steuerung rechts
  ui.lAnfang = platziere(createButton("⏮"), 1290, 128, 46, "dunkel");
  ui.lAnfang.attribute("title", "Zum ersten Schritt");
  ui.lAnfang.mousePressed(() => laborGehe(0));
  ui.lZurueck = platziere(createButton("◀"), 1342, 128, 46, "dunkel");
  ui.lZurueck.attribute("title", "Ein Schritt zurück (←)");
  ui.lZurueck.mousePressed(() => laborGehe(labor.schritt - 1));
  ui.lWeiter = platziere(createButton("▶"), 1394, 128, 46, "dunkel");
  ui.lWeiter.attribute("title", "Ein Schritt weiter (→)");
  ui.lWeiter.mousePressed(() => laborGehe(labor.schritt + 1));
  ui.lEnde = platziere(createButton("⏭"), 1446, 128, 46, "dunkel");
  ui.lEnde.attribute("title", "Zum letzten Schritt");
  ui.lEnde.mousePressed(() => laborGehe(Infinity));
  ui.lAuto = platziere(createButton("▶▶"), 1498, 128, 64, "primaer");
  ui.lAuto.attribute("title", "Abspielen / anhalten (Leertaste)");
  ui.lAuto.mousePressed(() => {
    laborAutoUmschalten();
    ui.lAuto.elt.blur();
  });
  ui.lRegler = platziere(createSlider(0, 1, 0, 1), 1290, 172, 272);
  ui.lRegler.addClass("regler");
  ui.lRegler.input(() => laborGehe(Number(ui.lRegler.value()), true));

  laborAufgabeWechseln(laborGespeicherteAufgabe());
}

function laborGespeicherteAufgabe() {
  try {
    const i = parseInt(localStorage.getItem(LABOR_SPEICHER + "aufgabe"), 10);
    return i >= 0 && i < LABOR_AUFGABEN.length ? i : 1;
  } catch (e) {
    return 1;
  }
}

function laborAufgabeWechseln(i) {
  labor.aufgabe = i;
  const a = laborAufgabe();
  let code = null;
  let eingabe = null;
  try {
    localStorage.setItem(LABOR_SPEICHER + "aufgabe", String(i));
    code = localStorage.getItem(LABOR_SPEICHER + "code-" + a.id);
    eingabe = localStorage.getItem(LABOR_SPEICHER + "eingabe-" + a.id);
  } catch (e) {
    // ohne Speicher: Vorlage
  }
  ui.lEditor.value(code !== null ? code : LABOR_VORLAGE);
  ui.lEingabe.value(eingabe !== null ? eingabe : a.eingabe || "");
  if (ui.lAufgabe.value() !== String(i)) {
    ui.lAufgabe.selected(String(i));
  }
  labor.lauf = null;
  labor.schritt = 0;
  labor.auto = false;
  labor.pruefung = null;
  labor.geaendert = false;
  laborNummern();
  if (typeof schreibeAdresse === "function" && modus === "labor") {
    schreibeAdresse();
  }
}

function laborSpeichern() {
  try {
    const a = laborAufgabe();
    localStorage.setItem(LABOR_SPEICHER + "code-" + a.id, ui.lEditor.value());
    localStorage.setItem(LABOR_SPEICHER + "eingabe-" + a.id, ui.lEingabe.value());
  } catch (e) {
    // kein Speicher verfügbar
  }
}

function laborNummern() {
  const n = String(ui.lEditor.value()).split("\n").length;
  let s = "";
  for (let i = 1; i <= n; i++) {
    s += i + "\n";
  }
  ui.lNummern.elt.textContent = s;
  ui.lNummern.elt.scrollTop = ui.lEditor.elt.scrollTop;
}

// Tab rückt ein, Enter übernimmt die Einrückung, Strg+Enter führt aus
function laborEditorTaste(ev) {
  const ta = ui.lEditor.elt;
  if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) {
    ev.preventDefault();
    laborStarten();
    return;
  }
  if (ev.key === "Tab") {
    ev.preventDefault();
    const a = ta.selectionStart;
    const e = ta.selectionEnd;
    ta.value = ta.value.slice(0, a) + "    " + ta.value.slice(e);
    ta.selectionStart = ta.selectionEnd = a + 4;
    ta.dispatchEvent(new Event("input"));
    return;
  }
  if (ev.key === "Enter") {
    const a = ta.selectionStart;
    const zeilenStart = ta.value.lastIndexOf("\n", a - 1) + 1;
    const einzug = ta.value.slice(zeilenStart, a).match(/^\s*/)[0] + (ta.value[a - 1] === "{" ? "    " : "");
    ev.preventDefault();
    ta.value = ta.value.slice(0, a) + "\n" + einzug + ta.value.slice(ta.selectionEnd);
    ta.selectionStart = ta.selectionEnd = a + 1 + einzug.length;
    ta.dispatchEvent(new Event("input"));
  }
}

// -----------------------------------------------------------------------------
// Ausführen, Schritte, Prüfen
// -----------------------------------------------------------------------------
function laborStarten() {
  laborNummern();
  labor.lauf = new CppLauf(ui.lEditor.value(), ui.lEingabe.value());
  labor.schritt = 0;
  labor.auto = false;
  labor.geaendert = false;
  labor.lauf.weiter(20000);
}

function laborSchritte() {
  return labor.lauf ? labor.lauf.schritte.length : 0;
}

function laborGehe(i, vomRegler) {
  if (!labor.lauf) {
    return;
  }
  labor.schritt = constrain(i, 0, Math.max(0, laborSchritte() - 1));
  if (!vomRegler) {
    labor.auto = labor.auto && labor.schritt < laborSchritte() - 1;
  }
}

function laborAutoUmschalten() {
  if (!labor.lauf) {
    laborStarten();
  }
  if (labor.schritt >= laborSchritte() - 1) {
    labor.schritt = 0;
  }
  labor.auto = !labor.auto;
  labor.letzterAuto = millis();
}

function laborPruefen() {
  const a = laborAufgabe();
  if (!a.tests.length) {
    labor.pruefung = { tests: [], ergebnisse: [], fertig: true, ohne: true };
    return;
  }
  labor.pruefung = { tests: a.tests, i: 0, lauf: null, ergebnisse: [], fertig: false };
}

// pro Bild ein Stück weiterrechnen, damit die Seite nicht einfriert
function laborLogik() {
  if (labor.lauf && !labor.lauf.fertig) {
    labor.lauf.weiter(150000);
  }
  const pr = labor.pruefung;
  if (pr && !pr.fertig) {
    if (!pr.lauf) {
      pr.lauf = new CppLauf(ui.lEditor.value(), pr.tests[pr.i].eingabe, { ohneBild: true });
    }
    if (pr.lauf.weiter(200000)) {
      const t = pr.tests[pr.i];
      let e;
      if (pr.lauf.fehler) {
        e = { ok: false, text: `${pr.lauf.fehler.art === "syntax" ? "Fehler beim Übersetzen" : "Laufzeitfehler"} (Zeile ${pr.lauf.fehler.zeile}): ${pr.lauf.fehler.message}` };
      } else {
        e = t.pruefe(pr.lauf.ausgabe());
      }
      pr.ergebnisse.push(Object.assign({ name: t.name, eingabe: t.eingabe }, e));
      pr.lauf = null;
      pr.i++;
      if (pr.i >= pr.tests.length || (pr.lauf === null && pr.ergebnisse[pr.ergebnisse.length - 1].text.startsWith("Fehler beim Übersetzen"))) {
        pr.fertig = true;
        if (pr.ergebnisse.every((x) => x.ok)) {
          pr.t0 = millis();
        }
      }
    }
  }
  if (labor.auto && labor.lauf && millis() - labor.letzterAuto > LABOR_TEMPO) {
    labor.letzterAuto = millis();
    if (labor.schritt < laborSchritte() - 1) {
      labor.schritt++;
    } else if (labor.lauf.fertig) {
      labor.auto = false;
    }
  }
}

function laborTaste() {
  if (keyCode === RIGHT_ARROW) {
    laborGehe(labor.schritt + 1);
    return false;
  }
  if (keyCode === LEFT_ARROW) {
    laborGehe(labor.schritt - 1);
    return false;
  }
  if (keyCode === HOME) {
    laborGehe(0);
    return false;
  }
  if (keyCode === END) {
    laborGehe(Infinity);
    return false;
  }
  if (key === " ") {
    laborAutoUmschalten();
    return false;
  }
  return undefined;
}

// -----------------------------------------------------------------------------
// Sichtbarkeit der Bedienelemente
// -----------------------------------------------------------------------------
function laborUiElemente() {
  return [ui.lAufgabe, ui.lNummern, ui.lEditor, ui.lEingabe, ui.lStart, ui.lPruefen, ui.lVorlage, ui.lAnfang, ui.lZurueck, ui.lWeiter, ui.lEnde, ui.lAuto, ui.lRegler];
}

function aktualisiereLaborUi(an) {
  for (const el of laborUiElemente()) {
    zeige(el, an);
  }
  if (!an) {
    return;
  }
  const n = laborSchritte();
  const hat = !!labor.lauf && n > 0;
  sperre(ui.lAnfang, !hat || labor.schritt === 0);
  sperre(ui.lZurueck, !hat || labor.schritt === 0);
  sperre(ui.lWeiter, !hat || labor.schritt >= n - 1);
  sperre(ui.lEnde, !hat || labor.schritt >= n - 1);
  sperre(ui.lRegler, !hat);
  beschrifte(ui.lAuto, labor.auto ? "■" : "▶▶");
  const max = String(Math.max(0, n - 1));
  if (ui.lRegler.elt.max !== max) {
    ui.lRegler.elt.max = max;
  }
  if (Number(ui.lRegler.value()) !== labor.schritt) {
    ui.lRegler.value(labor.schritt);
  }
  sperre(ui.lPruefen, !!(labor.pruefung && !labor.pruefung.fertig));
}

// -----------------------------------------------------------------------------
// Zeichnen
// -----------------------------------------------------------------------------
function zeichneLabor() {
  zeichneLaborAufgabe();
  zeichneLaborCodePanel();
  zeichneLaborAblauf();
  zeichneLaborKonsole();
  zeichneLaborPruefung();
}

function zeichneLaborAufgabe() {
  const p = P_L_AUFGABE;
  panel(p);
  const a = laborAufgabe();
  noStroke();
  fill(...FARBE.blass);
  textFont(SCHRIFT);
  textSize(12);
  textAlign(RIGHT, CENTER);
  text(a.seite ? `Skript „Einführung in C++“, ${a.seite}` : "", p.x + p.w - 16, p.y + KOPF_H / 2 + 1);
  const x = p.x + 18;
  const b = p.w - 36;
  let y = p.y + KOPF_H + 10;
  y += absatz(a.titel, x, y, b, 15, FARBE.text, true) + 4;
  textSize(13);
  const zeilenText = umbrechen(a.text, b);
  const platz = p.y + p.h - y - (a.tipp ? 34 : 8);
  const maxZeilen = Math.max(1, Math.floor(platz / (13 * 1.42)));
  const anzeigen = zeilenText.length > maxZeilen ? zeilenText.slice(0, maxZeilen - 1).concat([kuerze(zeilenText[maxZeilen - 1] + " …", b)]) : zeilenText;
  y += absatz(anzeigen.join("\n"), x, y, b + 40, 13, FARBE.text) + 4;
  if (a.tipp) {
    textSize(12);
    const tz = umbrechen("Tipp: " + a.tipp, b);
    absatz(tz.slice(0, 2).join("\n") + (tz.length > 2 ? " …" : ""), x, p.y + p.h - 12 - Math.min(2, tz.length) * 12 * 1.42, b + 40, 12, FARBE.blass);
  }
}

function zeichneLaborCodePanel() {
  const p = P_L_CODE;
  panel(p);
  noStroke();
  fill(...FARBE.blass);
  textFont(SCHRIFT);
  textSize(12);
  textAlign(RIGHT, CENTER);
  text("Tab rückt ein · wird im Browser gespeichert", p.x + p.w - 16, p.y + KOPF_H / 2 + 1);
  // Rahmen um Editor
  stroke(...FARBE.linie);
  strokeWeight(1);
  fill(...FARBE.flaeche2);
  rect(36, 338, 40, 430, 6, 0, 0, 6);
  noStroke();
  fill(...FARBE.grau);
  textFont(SCHRIFT);
  textStyle(BOLD);
  textSize(13);
  textAlign(LEFT, CENTER);
  text("Eingabe (cin)", 40, 800);
  textStyle(NORMAL);
  fill(...FARBE.blass);
  textSize(11);
  text("Werte mit Leerzeichen trennen", 40, 816);
}

function zeichneLaborAblauf() {
  const p = P_L_ABLAUF;
  panel(p);
  const b = { x: p.x + 18, y: p.y + KOPF_H + 12, w: p.w - 36, h: p.h - KOPF_H - 24 };
  const l = labor.lauf;
  if (!l) {
    absatz(
      "Schreibe links dein Programm und klicke auf „▶ Ausführen“.\n\nDann erscheint hier dein Code mit zwei Pfeilen: gelb = diese Zeile wurde gerade ausgeführt, rot = diese Zeile ist als Nächstes dran. Darunter siehst du den Speicher: alle Variablen mit ihren Werten, Schritt für Schritt.\n\nMit ◀ ▶ (oder den Pfeiltasten) gehst du durch den Ablauf, auch rückwärts.",
      b.x + 8,
      b.y + 10,
      b.w - 16,
      14,
      FARBE.grau
    );
    return;
  }
  if (l.fehler && l.fehler.art === "syntax") {
    zeichneLaborSyntaxFehler(l, b);
    return;
  }
  const s = l.schritte[labor.schritt];
  const vorher = labor.schritt > 0 ? l.schritte[labor.schritt - 1] : null;
  const zeilen = String(l.quelltext).replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n");

  // --- Code mit Pfeilen --------------------------------------------------------
  const zeilenH = 19;
  const codeHMax = Math.round(b.h * 0.56);
  // ab einer bestimmten Länge wird nicht weiter verkleinert, sondern mitgescrollt
  const f = Math.max(Math.min(1, codeHMax / (zeilen.length * zeilenH)), 0.84);
  const sichtbar = Math.floor(codeHMax / (zeilenH * f));
  const naechste = s && s.art !== "fertig" ? s.zeile : 0;
  const gerade = vorher ? vorher.zeile : 0;
  // bei langen Programmen mitscrollen, so dass die aktuelle Zeile sichtbar ist
  let start = 0;
  if (zeilen.length > sichtbar) {
    const ziel = naechste || gerade || 1;
    start = constrain(ziel - Math.floor(sichtbar / 2), 0, zeilen.length - sichtbar);
  }
  const hinweisZeilen = new Set((l.hinweise || []).filter((h) => !h.info).map((h) => h.zeile));
  push();
  translate(b.x, b.y);
  scale(f);
  const breite = b.w / f;
  for (let i = start; i < Math.min(zeilen.length, start + sichtbar); i++) {
    const nr = i + 1;
    const y = (i - start) * zeilenH;
    noStroke();
    if (s && s.art === "fehler" && nr === s.zeile) {
      fill(...FARBE.rotFlaeche);
      rect(34, y - 2, breite - 34, zeilenH, 3);
    } else if (nr === naechste) {
      fill(...hell(FARBE.akzent, 0.86));
      rect(34, y - 2, breite - 34, zeilenH, 3);
    } else if (nr === gerade) {
      fill(...hell(FARBE.senf, 0.7));
      rect(34, y - 2, breite - 34, zeilenH, 3);
    }
    fill(...(hinweisZeilen.has(nr) ? FARBE.senf : FARBE.blass));
    textFont(MONO);
    textStyle(hinweisZeilen.has(nr) ? BOLD : NORMAL);
    textSize(12);
    textAlign(RIGHT, TOP);
    text(String(nr), 56, y + 1);
    textStyle(NORMAL);
    fill(...laborCodeFarbe(zeilen[i]));
    textAlign(LEFT, TOP);
    textSize(13.5);
    text(zeilen[i], 66, y);
  }
  if (gerade && gerade - 1 >= start && gerade - 1 < start + sichtbar) {
    zeilenPfeil(2, (gerade - 1 - start) * zeilenH + zeilenH / 2 - 1, FARBE.senf, gerade === naechste);
  }
  if (naechste && naechste !== gerade && naechste - 1 >= start && naechste - 1 < start + sichtbar) {
    zeilenPfeil(2, (naechste - 1 - start) * zeilenH + zeilenH / 2 - 1, FARBE.akzent, false);
  }
  pop();
  const codeH = Math.min(zeilen.length, sichtbar) * zeilenH * f;

  // Legende + Zustand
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
  if (labor.geaendert) {
    fill(...FARBE.akzent);
    textStyle(BOLD);
    textAlign(RIGHT, CENTER);
    text("Code geändert – neu ausführen!", b.x + b.w, y + 7);
    textStyle(NORMAL);
  }
  y += 22;

  // Meldung zum aktuellen Schritt (Fehler, Ende, Funktionsaufruf …)
  if (s && (s.art === "fehler" || s.art === "fertig" || s.art === "aufruf" || s.art === "rueckgabe")) {
    const fehler = s.art === "fehler";
    const txt = fehler ? `Fehler in Zeile ${s.zeile}: ${s.text}` : s.art === "fertig" ? "Programm beendet." : s.text;
    textSize(13);
    const zl = umbrechen(txt, b.w - 24);
    const h = zl.length * 18 + 12;
    noStroke();
    fill(...(fehler ? FARBE.rotFlaeche : FARBE.flaeche2));
    rect(b.x, y, b.w, h, 6);
    absatz(zl.join("\n"), b.x + 12, y + 6, b.w - 24 + 40, 13, fehler ? FARBE.akzent : FARBE.grau, fehler);
    y += h + 8;
  }

  stroke(...FARBE.linie);
  strokeWeight(1);
  line(b.x, y, b.x + b.w, y);
  noStroke();
  y += 10;
  ueberschrift("Stack · Speicher der Variablen", b.x, y);
  y += 22;
  if (s) {
    zeichneLaborStack(s.bild, vorher ? vorher.bild : null, b.x, y, b.w, b.y + b.h - y);
  }
}

function zeichneLaborSyntaxFehler(l, b) {
  const zeilen = String(l.quelltext).replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n");
  const fz = l.fehler.zeile;
  let y = b.y;
  noStroke();
  textSize(14);
  const zl = umbrechen(`Fehler beim Übersetzen${fz ? ` in Zeile ${fz}` : ""}: ${l.fehler.message}`, b.w - 28);
  const h = zl.length * 20 + 16;
  fill(...FARBE.rotFlaeche);
  rect(b.x, y, b.w, h, 8);
  absatz(zl.join("\n"), b.x + 14, y + 8, b.w - 28 + 40, 14, FARBE.akzent, true);
  y += h + 14;
  absatz("Der Compiler übersetzt dein Programm erst, wenn es keine Fehler mehr enthält. Tipp: Oft liegt der Fehler in der Zeile davor (z. B. ein fehlendes ;).", b.x, y, b.w, 12, FARBE.grau);
  y += 44;
  const von = Math.max(1, fz - 5);
  const bis = Math.min(zeilen.length, fz + 5);
  for (let nr = von; nr <= bis; nr++) {
    if (nr === fz) {
      fill(...FARBE.rotFlaeche);
      rect(b.x, y - 2, b.w, 20, 3);
    }
    fill(...(nr === fz ? FARBE.akzent : FARBE.blass));
    textFont(MONO);
    textSize(12);
    textAlign(RIGHT, TOP);
    text(String(nr), b.x + 30, y + 1);
    fill(...laborCodeFarbe(zeilen[nr - 1] || ""));
    textAlign(LEFT, TOP);
    textSize(13.5);
    text(zeilen[nr - 1] || "", b.x + 42, y);
    y += 20;
  }
}

function laborCodeFarbe(txt) {
  const t = txt.trim();
  if (t.startsWith("//") || t.startsWith("/*") || t.startsWith("*")) {
    return FARBE.blass;
  }
  if (t.startsWith("#")) {
    return FARBE.gruen;
  }
  if (/^(if|else|while|for|do|return|switch|case|default|break|continue|int|long|short|unsigned|bool|string|double|float|char|const|void|using|\}|\{)\b/.test(t) || /^[{}]/.test(t)) {
    return FARBE.blau;
  }
  return FARBE.text;
}

// --- Stack -----------------------------------------------------------------------
function laborRahmenHoehe(r) {
  let h = 26 + 8;
  for (const v of r.variablen) {
    const w = r.vars[v.name];
    if (Array.isArray(w)) {
      h += Array.isArray(w[0]) ? 24 + 10 + Math.min(w.length, 4) * 24 + (w.length > 4 ? 14 : 0) : 24 + 34;
    } else {
      h += 24;
    }
  }
  if (!r.variablen.length) {
    h += 24;
  }
  if (r.rueckgabe !== undefined) {
    h += 26;
  }
  return h;
}

function zeichneLaborStack(bild, altBild, x, y, w, hMax) {
  if (!bild.length) {
    absatz("(leer – das Programm ist beendet, alle Variablen wurden freigegeben)", x, y + 4, w, 12, FARBE.blass);
    return;
  }
  // von oben (aktiver Rahmen) nach unten Platz verteilen; ältere ggf. einklappen
  const hoehen = bild.map(laborRahmenHoehe);
  const offen = bild.map(() => true);
  let summe = hoehen.reduce((s, h) => s + h + 8, 0);
  for (let i = 0; i < bild.length - 1 && summe > hMax; i++) {
    if (bild[i].global) {
      continue;
    }
    offen[i] = false;
    summe -= hoehen[i] - 26;
  }
  let ry = y;
  bild.forEach((r, i) => {
    const aktiv = i === bild.length - 1;
    const alt = altBild ? altBild.find((a, j) => j === i && a.name === r.name) : null;
    if (ry > y + hMax - 26) {
      return;
    }
    if (!offen[i]) {
      zeichneLaborRahmenKopf(r, x, ry, w, false, true);
      ry += 26 + 6;
      return;
    }
    ry += zeichneLaborRahmen(r, x, ry, w, aktiv, alt ? alt.vars : null, i < bild.length - 1 ? bild[i + 1].name : null) + 8;
  });
}

function zeichneLaborRahmenKopf(r, x, y, w, aktiv, eingeklappt, wartetAuf) {
  stroke(...(aktiv ? FARBE.blau : FARBE.linie));
  strokeWeight(aktiv ? 2 : 1);
  fill(...(aktiv ? hell(FARBE.blau, 0.85) : FARBE.flaeche2));
  rect(x, y, w, 26, 6, 6, eingeklappt ? 6 : 0, eingeklappt ? 6 : 0);
  noStroke();
  fill(...(aktiv ? FARBE.blau : FARBE.blass));
  textFont(MONO);
  textStyle(BOLD);
  textSize(13);
  textAlign(LEFT, CENTER);
  text(r.titel, x + 10, y + 13);
  textStyle(NORMAL);
  textFont(SCHRIFT);
  textSize(11);
  textAlign(RIGHT, CENTER);
  text(r.global ? "gilt im ganzen Programm" : aktiv ? "läuft gerade" : eingeklappt ? "eingeklappt" : `wartet auf ${wartetAuf}()`, x + w - 10, y + 13);
}

function zeichneLaborRahmen(r, x, y, w, aktiv, alt, wartetAuf) {
  const hoehe = laborRahmenHoehe(r);
  stroke(...(aktiv ? FARBE.blau : FARBE.linie));
  strokeWeight(aktiv ? 2 : 1);
  fill(...(aktiv ? FARBE.flaeche : FARBE.flaeche2));
  rect(x, y, w, hoehe, 6);
  zeichneLaborRahmenKopf(r, x, y, w, aktiv, false, wartetAuf);
  let zy = y + 26 + 6;
  if (!r.variablen.length) {
    noStroke();
    fill(...FARBE.blass);
    textFont(SCHRIFT);
    textSize(11);
    textAlign(LEFT, CENTER);
    text("(noch keine Variablen)", x + 12, zy + 12);
  }
  textFont(MONO);
  textSize(11);
  const einfach = r.variablen.filter((v) => !Array.isArray(r.vars[v.name]));
  const typB = Math.max(40, ...einfach.map((v) => textWidth(v.typ))) + 12;
  textSize(13);
  textStyle(BOLD);
  const nameB = Math.max(40, ...einfach.map((v) => textWidth(v.label))) + 16;
  textStyle(NORMAL);
  for (const v of r.variablen) {
    const wert = r.vars[v.name];
    const altWert = alt ? alt[v.name] : undefined;
    const neu = alt && !Object.prototype.hasOwnProperty.call(alt, v.name);
    noStroke();
    fill(...FARBE.blass);
    textFont(MONO);
    textSize(11);
    textAlign(LEFT, CENTER);
    text(v.typ, x + 12, zy + 12);
    fill(...(aktiv ? FARBE.text : FARBE.grau));
    textSize(13);
    textStyle(BOLD);
    const liste = Array.isArray(wert);
    textSize(11);
    const listenNameX = x + 12 + textWidth(v.typ) + 10;
    textSize(13);
    text(v.label, liste ? listenNameX : x + 12 + typB, zy + 12);
    textStyle(NORMAL);
    if (v.param || v.verweis) {
      fill(...FARBE.blass);
      textFont(SCHRIFT);
      textSize(11);
      textAlign(RIGHT, CENTER);
      text(v.verweis ? `Verweis auf ${v.verweis}` : "Parameter", x + w - 12, zy + 12);
    }
    if (liste) {
      zy += 24;
      if (Array.isArray(wert[0])) {
        zy += 10; // Platz für die Spaltennummern
        const zeilenZahl = Math.min(wert.length, 4);
        for (let zr = 0; zr < zeilenZahl; zr++) {
          noStroke();
          fill(...FARBE.blass);
          textFont(MONO);
          textSize(10);
          textAlign(RIGHT, CENTER);
          text(`[${zr}]`, x + 36, zy + 12);
          laborZellen(wert[zr], altWert && !neu ? altWert[zr] : null, x + 42, zy, w - 54, aktiv, zr === 0);
          zy += 24;
        }
        if (wert.length > 4) {
          fill(...FARBE.blass);
          textFont(SCHRIFT);
          textSize(10);
          textAlign(LEFT, CENTER);
          text(`… insgesamt ${wert.length} Zeilen`, x + 42, zy + 5);
          zy += 14;
        }
      } else {
        laborZellen(wert, neu ? null : altWert, x + 12, zy + 10, w - 24, aktiv, true);
        zy += 34;
      }
      continue;
    }
    const wx = x + 12 + typB + nameB;
    const geaendert = alt && !neu && altWert !== wert && wert !== undefined;
    const txt = wert === undefined ? "?" : wert;
    textFont(MONO);
    textSize(13);
    const kb = Math.min(w - (wx - x) - 90, Math.max(54, textWidth(txt) + 24));
    stroke(...FARBE.linie);
    strokeWeight(1);
    fill(...(geaendert || (neu && wert !== undefined) ? hell(FARBE.senf, 0.62) : FARBE.flaeche));
    if (wert === undefined) {
      drawingContext.setLineDash([4, 3]);
    }
    rect(wx, zy + 2, kb, 20, 3);
    drawingContext.setLineDash([]);
    noStroke();
    fill(...(wert === undefined ? FARBE.blass : aktiv ? FARBE.text : FARBE.grau));
    textStyle(geaendert ? BOLD : NORMAL);
    textAlign(LEFT, CENTER);
    text(kuerze(txt, kb - 12), wx + 8, zy + 12);
    textStyle(NORMAL);
    zy += 24;
  }
  if (r.rueckgabe !== undefined) {
    noStroke();
    fill(...FARBE.gruen);
    textFont(SCHRIFT);
    textStyle(BOLD);
    textSize(12);
    textAlign(LEFT, CENTER);
    text("Rückgabewert", x + 12, zy + 12);
    textStyle(NORMAL);
    fill(...FARBE.gruenFlaeche);
    rect(x + 12 + typB + nameB, zy + 2, Math.max(54, textWidth(r.rueckgabe) + 24), 20, 3);
    fill(...FARBE.gruen);
    textFont(MONO);
    textSize(13);
    text(r.rueckgabe, x + 20 + typB + nameB, zy + 12);
  }
  return hoehe;
}

// Array-Zellen mit Index; bei sehr langen Arrays nur der Anfang
function laborZellen(liste, alt, x, y, b, aktiv, mitIndex) {
  textFont(MONO);
  textSize(12);
  const n = liste.length;
  const breiteste = Math.max(16, ...liste.slice(0, 40).map((w) => textWidth(w === undefined ? "?" : w))) + 12;
  const zb = Math.max(28, Math.min(70, breiteste));
  let anzahl = Math.floor(b / zb);
  const gekuerzt = anzahl < n;
  if (gekuerzt) {
    anzahl = Math.max(1, Math.floor((b - 70) / zb));
  } else {
    anzahl = n;
  }
  for (let i = 0; i < anzahl; i++) {
    const w = liste[i];
    const zx = x + i * zb;
    const geaendert = alt && alt[i] !== w && w !== undefined;
    if (mitIndex) {
      noStroke();
      fill(...FARBE.blass);
      textSize(9);
      textAlign(CENTER, BOTTOM);
      text(String(i), zx + zb / 2, y);
    }
    stroke(...FARBE.linie);
    strokeWeight(1);
    fill(...(geaendert ? hell(FARBE.senf, 0.62) : w === undefined ? FARBE.flaeche2 : FARBE.flaeche));
    rect(zx, y + 1, zb, 20);
    noStroke();
    fill(...(w === undefined ? FARBE.blass : aktiv ? FARBE.text : FARBE.grau));
    textSize(12);
    textAlign(CENTER, CENTER);
    text(kuerze(w === undefined ? "?" : w, zb - 4), zx + zb / 2, y + 11);
  }
  if (gekuerzt) {
    noStroke();
    fill(...FARBE.blass);
    textFont(SCHRIFT);
    textSize(11);
    textAlign(LEFT, CENTER);
    text(`… ${n} Elemente`, x + anzahl * zb + 8, y + 11);
  }
}

// --- Konsole -----------------------------------------------------------------------
function zeichneLaborKonsole() {
  const p = P_L_KONSOLE;
  panel(p);
  const l = labor.lauf;
  const n = laborSchritte();
  noStroke();
  fill(...FARBE.grau);
  textFont(SCHRIFT);
  textSize(12);
  textAlign(LEFT, CENTER);
  let info = "noch nicht ausgeführt";
  if (l && l.fehler && l.fehler.art === "syntax") {
    info = "nicht übersetzbar – siehe Fehler";
  } else if (l) {
    info = `Schritt ${(labor.schritt + 1).toLocaleString("de-DE")} von ${n.toLocaleString("de-DE")}${l.fertig ? "" : " …"}`;
  }
  text(info, p.x + 16, p.y + 132);
  if (l && l.gekuerzt) {
    fill(...FARBE.senf);
    textSize(11);
    const txt = l.fertig ? `Aufgezeichnet sind nur die ersten ${n.toLocaleString("de-DE")} von ${l.anzahl.toLocaleString("de-DE")} Schritten. Die Ausgabe unten ist vollständig.` : `läuft … ${l.anzahl.toLocaleString("de-DE")} Schritte`;
    absatz(txt, p.x + 16, p.y + 142, p.w - 32, 11, FARBE.senf);
  }

  // Bildschirm
  const kx = p.x + 14;
  const ky = p.y + 180;
  const kb = p.w - 28;
  const kh = p.h - 180 - 14;
  fill(...(dunkelModus ? [12, 12, 11] : [29, 29, 28]));
  rect(kx, ky, kb, kh, 8);
  if (!l || (l.fehler && l.fehler.art === "syntax")) {
    fill(140, 135, 126);
    textFont(SCHRIFT);
    textSize(12);
    textAlign(LEFT, TOP);
    text("(Ausgabe des Programms)", kx + 10, ky + 10);
    return;
  }
  // am letzten aufgezeichneten Schritt die ganze Ausgabe zeigen
  const s = l.schritte[labor.schritt];
  const amEnde = labor.schritt >= n - 1 && l.fertig;
  const segmente = amEnde || !s ? l.konsole() : l.konsoleBei(s.konsole);
  // in Zeilen zerlegen (Eingaben markieren) und wie im Terminal umbrechen
  textFont(MONO);
  textSize(12);
  const spalten = Math.max(10, Math.floor((kb - 20) / textWidth("M")));
  const zh = 16;
  const maxZ = Math.floor((kh - 16) / zh);
  const anzeigen = laborKonsolenZeilen(segmente, spalten, maxZ);
  textAlign(LEFT, TOP);
  anzeigen.forEach((teile, i) => {
    let tx = kx + 10;
    for (const t of teile) {
      fill(...(t.ein ? [222, 166, 72] : [236, 232, 224]));
      text(t.text, tx, ky + 8 + i * zh);
      tx += textWidth(t.text);
    }
  });
  // Cursor am Ende
  if (!amEnde && frameCount % 60 < 30) {
    const letzte = anzeigen.length - 1;
    let tx = kx + 10;
    for (const t of anzeigen[letzte] || []) {
      tx += textWidth(t.text);
    }
    fill(236, 232, 224);
    rect(Math.min(tx, kx + kb - 14), ky + 8 + letzte * zh + 1, 7, 13);
  }
  if (segmente.some((seg) => seg.ein)) {
    fill(140, 135, 126);
    textFont(SCHRIFT);
    textSize(10);
    textAlign(RIGHT, BOTTOM);
    text("gelb = deine Eingabe (cin)", kx + kb - 8, ky + kh - 4);
  }
}

// Die letzten maxZ Bildschirmzeilen der Konsole; lange Zeilen werden nach
// „spalten“ Zeichen umgebrochen. Gearbeitet wird vom Ende her, damit auch
// riesige Ausgaben (z. B. 5000 Zahlen in einer Zeile) schnell bleiben.
function laborKonsolenZeilen(segmente, spalten, maxZ) {
  const zeilen = [[]];
  for (const seg of segmente) {
    const teile = seg.text.split("\n");
    teile.forEach((t, i) => {
      if (i > 0) {
        zeilen.push([]);
      }
      if (t.length) {
        zeilen[zeilen.length - 1].push({ text: t.replace(/\t/g, "    "), ein: seg.ein });
      }
    });
  }
  const aus = [];
  for (let z = zeilen.length - 1; z >= 0 && aus.length < maxZ; z--) {
    const teile = zeilen[z];
    const laenge = teile.reduce((n, t) => n + t.text.length, 0);
    const stuecke = Math.max(1, Math.ceil(laenge / spalten));
    // nur so viele Stücke vom Zeilenende, wie noch gebraucht werden
    const ab = Math.max(0, stuecke - (maxZ - aus.length));
    const block = [];
    for (let k = ab; k < stuecke; k++) {
      const von = k * spalten;
      const bis = von + spalten;
      const zeile = [];
      let pos = 0;
      for (const t of teile) {
        const a = Math.max(von, pos);
        const e = Math.min(bis, pos + t.text.length);
        if (a < e) {
          zeile.push({ text: t.text.slice(a - pos, e - pos), ein: t.ein });
        }
        pos += t.text.length;
        if (pos >= bis) {
          break;
        }
      }
      block.push(zeile);
    }
    aus.unshift(...block);
  }
  return aus.slice(-maxZ);
}

// --- Prüfung und Richtlinien-Hinweise -------------------------------------------
function zeichneLaborPruefung() {
  const p = P_L_PRUEF;
  p.titel = labor.pruefung ? "Prüfung" : "Hinweise";
  panel(p);
  const x = p.x + 16;
  const b = p.w - 32;
  let y = p.y + KOPF_H + 10;
  const pr = labor.pruefung;
  if (pr) {
    if (pr.ohne) {
      absatz("Für diese Aufgabe gibt es keine automatische Prüfung. Führe dein Programm aus und vergleiche die Ausgabe mit der Aufgabenstellung.", x, y, b, 12, FARBE.grau);
      return;
    }
    for (const e of pr.ergebnisse) {
      noStroke();
      fill(...(e.ok ? FARBE.gruen : FARBE.akzent));
      textFont(SCHRIFT);
      textStyle(BOLD);
      textSize(12);
      textAlign(LEFT, TOP);
      text(kuerze(`${e.ok ? "✓" : "✗"} ${e.name}${e.eingabe ? ` (Eingabe ${e.eingabe})` : ""}`, b), x, y);
      textStyle(NORMAL);
      y += 16;
      fill(...FARBE.grau);
      textSize(11);
      const zl = umbrechen(e.text, b - 12).slice(0, e.ok ? 1 : 3);
      for (const z of zl) {
        text(z, x + 12, y);
        y += 13;
      }
      y += 4;
      if (y > p.y + p.h - 30) {
        break;
      }
    }
    if (!pr.fertig) {
      fill(...FARBE.blass);
      textSize(12);
      text(`prüfe Testfall ${pr.i + 1} von ${pr.tests.length} …`, x, y);
    } else if (pr.ergebnisse.length && pr.ergebnisse.every((e) => e.ok)) {
      fill(...FARBE.gruen);
      textStyle(BOLD);
      textSize(13);
      text("Alle Testfälle bestanden!", x, Math.min(y + 2, p.y + p.h - 22));
      textStyle(NORMAL);
    }
    return;
  }
  // ohne Prüfung: Richtlinien-Hinweise des letzten Laufs
  const l = labor.lauf;
  const hinweise = l ? (l.hinweise || []).filter((h) => !h.info) : [];
  if (!l) {
    absatz("„✓ Prüfen“ testet dein Programm mit mehreren Eingaben. Hinweise zum Programmierstil (z. B. Variablen zu Beginn deklarieren) erscheinen hier nach dem Ausführen.", x, y, b, 12, FARBE.grau);
    return;
  }
  if (!hinweise.length) {
    absatz(l.fehler && l.fehler.art === "syntax" ? "Erst den Fehler beheben." : "Keine Hinweise – sauber programmiert!", x, y, b, 12, l.fehler ? FARBE.grau : FARBE.gruen, true);
    return;
  }
  for (const h of hinweise) {
    noStroke();
    fill(...FARBE.senf);
    textFont(SCHRIFT);
    textStyle(BOLD);
    textSize(11);
    textAlign(LEFT, TOP);
    text(`Zeile ${h.zeile}`, x, y);
    textStyle(NORMAL);
    fill(...FARBE.grau);
    const zl = umbrechen(h.text, b - 52).slice(0, 3);
    zl.forEach((z, i) => text(z, x + 52, y + i * 13));
    y += zl.length * 13 + 6;
    if (y > p.y + p.h - 20) {
      break;
    }
  }
}
