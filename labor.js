// =============================================================================
//  labor.js – Modus „Code-Labor“: eigener C++-Code Schritt für Schritt
// =============================================================================
//  Links:  Aufgabe und der Editor. Der Ablauf wird direkt im Quellcode
//          angezeigt: gelb = Zeile wurde gerade ausgeführt, rot = als Nächstes.
//          Darunter Meldungen und die Schrittsteuerung.
//  Rechts: Speicher (Stack-Rahmen), Konsole, Prüfung bzw. Hinweise
//  Ausführung: labor-interpreter.js (CppLauf), Aufgaben: labor-aufgaben.js
// =============================================================================

const P_L_AUFGABE = { x: 24, y: 84, w: 760, h: 196, titel: "Aufgabe" };
const P_L_CODE = { x: 24, y: 296, w: 760, h: 588, titel: "Quellcode (C++)" };
const P_L_SPEICHER = { x: 800, y: 84, w: 776, h: 384, titel: "Speicher (Stack)" };
const P_L_KONSOLE = { x: 800, y: 484, w: 476, h: 400, titel: "Konsole" };
const P_L_PRUEF = { x: 1292, y: 484, w: 284, h: 400, titel: "Prüfung" };

// Lage der Teile im Quellcode-Panel
const L_EDITOR = { x: 40, y: 386, w: 728, h: 400 };
const L_STATUS_Y = 794;
const L_STEUER_Y = 838;

const LABOR_SPEICHER = "algokoch-labor-";
const LABOR_TEMPO = 450; // ms pro Schritt beim Abspielen
const LABOR_SCHRIFT_MIN = 0.7;
const LABOR_SCHRIFT_MAX = 2;

const labor = {
  aufgabe: 0, // Index in LABOR_AUFGABEN
  lauf: null, // CppLauf mit Aufzeichnung
  schritt: 0, // angezeigter Schritt
  auto: false,
  letzterAuto: 0,
  geaendert: false, // Editor seit dem letzten Lauf geändert
  pruefung: null, // {tests, i, lauf, ergebnisse, fertig}
  schrift: 1, // Schriftgröße des Editors (Faktor)
  anzeige: "", // zuletzt gezeichneter Zustand der Markierungen im Editor
  zuletztGescrollt: -1,
};

// Das Editor-Element wird beim Abdocken in das zweite Fenster verschoben.
// So bleiben Text, Markierungen und Eingabeereignisse unmittelbar erhalten.
let laborEditorFenster = null;
let laborEditorEltern = null;
let laborFensterSteuerung = null;
let laborLetzteLogik = 0;

function laborEditorAndocken() {
  const fenster = laborEditorFenster;
  if (laborFensterSteuerung && fenster) fenster.clearInterval(laborFensterSteuerung.timer);
  laborFensterSteuerung = null;
  laborEditorFenster = null;
  if (laborEditorEltern && ui.lBox.elt.parentNode !== laborEditorEltern) {
    laborEditorEltern.appendChild(ui.lBox.elt);
  }
  laborEditorEltern = null;
  labor.anzeige = "";
  if (ui.lAbdocken) beschrifte(ui.lAbdocken, "↗ Abdocken");
  if (fenster && !fenster.closed) fenster.close();
}

function laborEditorAbdocken() {
  if (laborEditorFenster && !laborEditorFenster.closed) {
    laborEditorFenster.focus();
    return;
  }
  const fenster = window.open("", "algokoch-code-editor", "popup,width=1000,height=740,resizable=yes,scrollbars=yes");
  if (!fenster) {
    window.alert("Das Editor-Fenster wurde vom Browser blockiert. Bitte erlaube Pop-ups für diese Seite.");
    return;
  }
  laborEditorFenster = fenster;
  laborEditorEltern = ui.lBox.elt.parentNode;
  beschrifte(ui.lAbdocken, "↙ Andocken");
  const doc = fenster.document;
  doc.title = "Code-Labor · Editor";
  doc.documentElement.lang = "de";
  doc.documentElement.className = document.documentElement.className + " editor-fenster";
  doc.head.replaceChildren();
  for (const quelle of document.querySelectorAll('link[rel="stylesheet"]')) {
    const link = doc.createElement("link");
    link.rel = "stylesheet";
    link.href = quelle.href;
    link.addEventListener("load", () => { labor.anzeige = ""; laborWerteStand = null; });
    doc.head.appendChild(link);
  }
  const leiste = doc.createElement("header");
  leiste.className = "editor-fenster-leiste";
  const titel = doc.createElement("strong");
  titel.textContent = "Code-Labor · Editor";
  leiste.appendChild(titel);
  const knopf = (text, aktion, ziel = leiste, titel = text) => {
    const el = doc.createElement("button");
    el.type = "button";
    el.className = "ui";
    el.textContent = text;
    el.title = titel;
    el.addEventListener("click", aktion);
    ziel.appendChild(el);
    return el;
  };
  knopf("A−", () => laborSchrift(labor.schrift - 0.1));
  knopf("A+", () => laborSchrift(labor.schrift + 0.1));
  knopf("▶ Ausführen", laborStarten);
  knopf("↙ Andocken", laborEditorAndocken);
  const steuerung = doc.createElement("footer");
  steuerung.className = "editor-fenster-steuerung";
  const gehe = (schritt) => {
    labor.auto = false;
    laborGehe(schritt);
    laborFensterAktualisieren();
  };
  const anfang = knopf("⏮", () => gehe(0), steuerung, "Zum Anfang");
  const zurueck = knopf("◀", () => gehe(labor.schritt - 1), steuerung, "Ein Schritt zurück");
  const weiter = knopf("▶", () => gehe(labor.schritt + 1), steuerung, "Ein Schritt weiter");
  const ende = knopf("⏭", () => gehe(Infinity), steuerung, "Zum Ende");
  const auto = knopf("▶▶", () => { laborAutoUmschalten(); laborFensterAktualisieren(); }, steuerung, "Abspielen / anhalten");
  const regler = doc.createElement("input");
  regler.type = "range";
  regler.min = "0";
  regler.max = "0";
  regler.value = "0";
  regler.setAttribute("aria-label", "Programmschritt");
  regler.addEventListener("input", () => gehe(Number(regler.value)));
  steuerung.appendChild(regler);
  const status = doc.createElement("span");
  status.className = "editor-fenster-status";
  status.setAttribute("aria-live", "off");
  steuerung.appendChild(status);
  laborFensterSteuerung = { anfang, zurueck, weiter, ende, auto, regler, status, timer: null };
  // Das Hauptfenster kann im Hintergrund seine Bildanimation anhalten.
  laborFensterSteuerung.timer = fenster.setInterval(() => {
    if (performance.now() - laborLetzteLogik > 120 && modus === "labor") laborLogik();
    laborFensterAktualisieren();
    if (modus === "labor") laborEditorAnzeige();
  }, 100);
  doc.addEventListener("keydown", (ev) => {
    if (ev.altKey && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(ev.key)) {
      gehe(ev.key === "ArrowLeft" ? labor.schritt - 1 : ev.key === "ArrowRight" ? labor.schritt + 1 : ev.key === "Home" ? 0 : Infinity);
      ev.preventDefault();
      return;
    }
    if ((ev.ctrlKey || ev.metaKey) && ev.code === "Space") {
      ev.preventDefault();
      laborAutoUmschalten();
      laborFensterAktualisieren();
      return;
    }
    if (ev.target === ui.lEditor.elt || ["INPUT", "BUTTON"].includes(ev.target.tagName)) return;
    if (ev.key === "ArrowLeft") gehe(labor.schritt - 1);
    else if (ev.key === "ArrowRight") gehe(labor.schritt + 1);
    else if (ev.key === "Home") gehe(0);
    else if (ev.key === "End") gehe(Infinity);
    else if (ev.key === " ") laborAutoUmschalten();
    else return;
    ev.preventDefault();
    laborFensterAktualisieren();
  });
  steuerung.title = "Pfeiltasten für Schritte außerhalb des Editors. Im Editor: Alt+Pfeil für Schritte, Strg+Leertaste für Wiedergabe.";
  doc.body.replaceChildren(leiste, ui.lBox.elt, steuerung);
  laborFensterAktualisieren();
  const beimSchliessen = () => {
    if (laborEditorFenster === fenster) laborEditorAndocken();
  };
  fenster.addEventListener("pagehide", beimSchliessen, { once: true });
  labor.anzeige = "";
  ui.lEditor.elt.focus();
}

function laborFensterAktualisieren() {
  if (!laborFensterSteuerung) return;
  const s = laborFensterSteuerung;
  const n = laborSchritte();
  const hat = !!labor.lauf && !labor.geaendert && n > 0;
  s.anfang.disabled = s.zurueck.disabled = !hat || labor.schritt === 0;
  s.weiter.disabled = s.ende.disabled = !hat || labor.schritt >= n - 1;
  s.regler.disabled = !hat;
  s.regler.max = String(Math.max(0, n - 1));
  s.regler.value = String(labor.schritt);
  s.auto.textContent = labor.auto ? "■" : "▶▶";
  const text = labor.geaendert ? "Code geändert · neu ausführen" : hat ? `Schritt ${labor.schritt + 1} / ${n}` : "Noch nicht ausgeführt";
  if (s.status.textContent !== text) s.status.textContent = text;
}

window.addEventListener("pagehide", () => {
  if (laborEditorFenster) laborEditorAndocken();
});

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

  // Knopf „IEEE 754 ansehen“ im Hinweis-Kasten der Aufgabe (nur wo nötig)
  ui.lIeee = platziere(createButton("IEEE 754 ansehen"), 0, 0, 150, "klein");
  ui.lIeee.attribute("title", "Zeigt, wie die Zahl als float/double gespeichert wird");
  ui.lIeee.mousePressed(() => {
    const a = laborAufgabe();
    const w = parseFloat(String(ui.lEingabe.value()).replace(",", "."));
    oeffneIeee(isFinite(w) ? ui.lEingabe.value().trim().split(/\s+/)[0] : a.ieee);
    ui.lIeee.elt.blur();
  });

  // --- Kopf des Quellcode-Panels: Schriftgröße und Vorlage ---------------------
  ui.lAbdocken = platziere(createButton("↗ Abdocken"), 384, 300, 112, "klein");
  ui.lAbdocken.attribute("title", "Editor in einem eigenen Browserfenster öffnen");
  ui.lAbdocken.elt.addEventListener("click", () => {
    if (laborEditorFenster && !laborEditorFenster.closed) laborEditorAndocken();
    else laborEditorAbdocken();
    ui.lAbdocken.elt.blur();
  });
  ui.lKleiner = platziere(createButton("A−"), 548, 300, 42, "klein");
  ui.lKleiner.attribute("title", "Schrift im Editor kleiner");
  ui.lKleiner.mousePressed(() => {
    laborSchrift(labor.schrift - 0.1);
    ui.lKleiner.elt.blur();
  });
  ui.lGroesser = platziere(createButton("A+"), 642, 300, 42, "klein");
  ui.lGroesser.attribute("title", "Schrift im Editor größer");
  ui.lGroesser.mousePressed(() => {
    laborSchrift(labor.schrift + 0.1);
    ui.lGroesser.elt.blur();
  });
  ui.lVorlage = platziere(createButton("↺ Vorlage"), 692, 300, 84, "klein");
  ui.lVorlage.attribute("title", "Editor leeren und mit dem Grundgerüst neu beginnen");
  ui.lVorlage.mousePressed(() => {
    if (window.confirm("Deinen Code für diese Aufgabe löschen und mit der Vorlage neu beginnen?")) {
      ui.lEditor.value(LABOR_VORLAGE);
      laborCodeGeaendert();
    }
    ui.lVorlage.elt.blur();
  });

  // --- Eingabe und Ausführen ---------------------------------------------------------
  ui.lEingabe = platziere(createInput(""), 172, 342, 280, "feld");
  ui.lEingabe.attribute("placeholder", "Werte für cin, z. B. 21 14");
  ui.lEingabe.attribute("autocomplete", "off");
  ui.lEingabe.elt.addEventListener("input", laborSpeichern);
  ui.lEingabe.elt.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      laborStarten();
    }
  });
  ui.lStart = platziere(createButton("▶ Ausführen"), 462, 340, 180, "primaer");
  ui.lStart.attribute("title", "Programm übersetzen und ausführen (Strg+Enter)");
  ui.lStart.mousePressed(() => {
    laborStarten();
    ui.lStart.elt.blur();
  });
  ui.lPruefen = platziere(createButton("✓ Prüfen"), 652, 340, 116, "dunkel");
  ui.lPruefen.attribute("title", "Programm mit mehreren Testeingaben prüfen");
  ui.lPruefen.mousePressed(() => {
    laborPruefen();
    ui.lPruefen.elt.blur();
  });

  // --- Editor: Randspalte (Zeilennummern, Pfeile) + Textfeld mit Markierungen ------
  ui.lBox = platziere(createDiv(""), L_EDITOR.x, L_EDITOR.y, L_EDITOR.w, "laboreditor");
  ui.lBox._pos.h = L_EDITOR.h;
  ui.lRinne = createDiv("").addClass("le-rinne").parent(ui.lBox);
  ui.lRinneInnen = createDiv("").addClass("le-rinne-innen").parent(ui.lRinne);
  const flaeche = createDiv("").addClass("le-flaeche").parent(ui.lBox);
  ui.lMarken = createDiv("").addClass("le-marken").parent(flaeche);
  ui.lWerte = createDiv("").addClass("le-werte").parent(flaeche);
  ui.lWerteInnen = createDiv("").addClass("le-werte-innen").parent(ui.lWerte);
  ui.lEditor = createElement("textarea").addClass("le-text").parent(flaeche);
  ui.lEditor.attribute("spellcheck", "false");
  ui.lEditor.attribute("autocomplete", "off");
  ui.lEditor.attribute("wrap", "off");
  ui.lEditor.attribute("aria-label", "C++-Quellcode");
  ui.lEditor.elt.addEventListener("input", laborCodeGeaendert);
  ui.lEditor.elt.addEventListener("scroll", laborEditorScroll);
  ui.lEditor.elt.addEventListener("keydown", laborEditorTaste);
  // Auch über der Zeilennummernspalte lässt sich der Editor scrollen.
  ui.lBox.elt.addEventListener("wheel", (ev) => {
    const ta = ui.lEditor.elt;
    if (ev.target === ta) return;
    const faktor = ev.deltaMode === 1 ? 20 : ev.deltaMode === 2 ? ta.clientHeight : 1;
    const vorher = ta.scrollTop;
    ta.scrollTop += ev.deltaY * faktor;
    ta.scrollLeft += ev.deltaX * faktor;
    if (ta.scrollTop !== vorher || ev.deltaX) ev.preventDefault();
  }, { passive: false });
  const scrollbarAnpassen = () => {
    const ta = ui.lEditor.elt;
    if (ta.offsetWidth) {
      flaeche.elt.style.setProperty("--le-scrollbar", `${ta.offsetWidth - ta.clientWidth}px`);
      flaeche.elt.style.setProperty("--le-scrollbar-unten", `${ta.offsetHeight - ta.clientHeight}px`);
    }
  };
  if (typeof ResizeObserver !== "undefined") {
    const beobachter = new ResizeObserver(scrollbarAnpassen);
    beobachter.observe(ui.lEditor.elt);
  }
  scrollbarAnpassen();

  // --- Schrittsteuerung unter dem Editor -----------------------------------------
  ui.lAnfang = platziere(createButton("⏮"), 40, L_STEUER_Y, 44, "dunkel");
  ui.lAnfang.attribute("title", "Zum ersten Schritt (Pos1)");
  ui.lAnfang.mousePressed(() => laborGehe(0));
  ui.lZurueck = platziere(createButton("◀"), 90, L_STEUER_Y, 44, "dunkel");
  ui.lZurueck.attribute("title", "Ein Schritt zurück (←)");
  ui.lZurueck.mousePressed(() => laborGehe(labor.schritt - 1));
  ui.lWeiter = platziere(createButton("▶"), 140, L_STEUER_Y, 44, "dunkel");
  ui.lWeiter.attribute("title", "Ein Schritt weiter (→)");
  ui.lWeiter.mousePressed(() => laborGehe(labor.schritt + 1));
  ui.lEnde = platziere(createButton("⏭"), 190, L_STEUER_Y, 44, "dunkel");
  ui.lEnde.attribute("title", "Zum letzten Schritt (Ende)");
  ui.lEnde.mousePressed(() => laborGehe(Infinity));
  ui.lAuto = platziere(createButton("▶▶"), 240, L_STEUER_Y, 58, "primaer");
  ui.lAuto.attribute("title", "Abspielen / anhalten (Leertaste)");
  ui.lAuto.mousePressed(() => {
    laborAutoUmschalten();
    ui.lAuto.elt.blur();
  });
  ui.lRegler = platziere(createSlider(0, 1, 0, 1), 314, L_STEUER_Y + 7, 270);
  ui.lRegler.addClass("regler");
  ui.lRegler.input(() => laborGehe(Number(ui.lRegler.value()), true));

  laborSchrift(laborGespeicherteSchrift());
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

function laborGespeicherteSchrift() {
  try {
    const f = parseFloat(localStorage.getItem(LABOR_SPEICHER + "schrift"));
    return isFinite(f) ? f : 1;
  } catch (e) {
    return 1;
  }
}

// Schriftgröße des Editors (Randspalte, Markierungen und Text wachsen mit)
function laborSchrift(f) {
  labor.schrift = Math.round(constrain(f, LABOR_SCHRIFT_MIN, LABOR_SCHRIFT_MAX) * 10) / 10;
  ui.lBox.elt.style.setProperty("--ed", String(labor.schrift));
  try {
    localStorage.setItem(LABOR_SPEICHER + "schrift", String(labor.schrift));
  } catch (e) {
    // kein Speicher verfügbar
  }
  labor.anzeige = "";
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
  labor.anzeige = "";
  ui.lEditor.elt.scrollTop = 0;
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

function laborCodeGeaendert() {
  labor.geaendert = !!labor.lauf;
  labor.auto = false;
  labor.anzeige = "";
  laborSpeichern();
}

function laborEditorScroll() {
  const y = ui.lEditor.elt.scrollTop;
  ui.lRinneInnen.elt.style.transform = `translateY(${-y}px)`;
  ui.lMarken.elt.style.transform = `translateY(${-y}px)`;
  ui.lWerteInnen.elt.style.transform = `translateY(${-y}px)`;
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
// Ablauf im Editor: Zeilennummern, Markierungen, Pfeile
// -----------------------------------------------------------------------------
// Welche Zeilen gerade markiert werden
function laborMarkierung() {
  const m = { gerade: 0, naechste: 0, fehler: 0, hinweise: [] };
  const l = labor.lauf;
  if (!l || labor.geaendert) {
    return m;
  }
  m.hinweise = (l.hinweise || []).filter((h) => !h.info).map((h) => h.zeile);
  if (l.fehler && l.fehler.art === "syntax") {
    m.fehler = l.fehler.zeile;
    return m;
  }
  const s = l.schritte[labor.schritt];
  const vorher = labor.schritt > 0 ? l.schritte[labor.schritt - 1] : null;
  if (s && s.art === "fehler") {
    m.fehler = s.zeile;
  } else if (s && s.art !== "fertig") {
    m.naechste = s.zeile;
  }
  m.gerade = vorher ? vorher.zeile : 0;
  return m;
}

function laborWertText(wert, tiefe = 0) {
  if (wert === undefined) return "?";
  if (!Array.isArray(wert)) return String(wert);
  if (tiefe > 1) return "[…]";
  const teile = wert.slice(0, 5).map((w) => laborWertText(w, tiefe + 1));
  if (wert.length > 5) teile.push("…");
  return `[${teile.join(", ")}]`;
}

// Werte stehen auf Höhe der Deklaration. Bei Rekursion zeigt die jüngste
// aktive Instanz derselben Deklaration ihren Wert.
let laborWerteStand = null;
function laborEditorWerte() {
  const lauf = labor.lauf;
  const schritt = lauf && !labor.geaendert ? lauf.schritte[labor.schritt] : null;
  const ta = ui.lEditor.elt;
  if (laborWerteStand && laborWerteStand.schritt === schritt &&
      laborWerteStand.schrift === labor.schrift && laborWerteStand.breite === width &&
      laborWerteStand.dokument === ta.ownerDocument) return;
  laborWerteStand = { schritt, schrift: labor.schrift, breite: width, dokument: ta.ownerDocument };
  const zeilen = new Map();
  const vorher = lauf && labor.schritt > 0 ? lauf.schritte[labor.schritt - 1] : null;
  const alteWerte = new Map();
  for (const [i, rahmen] of ((vorher && vorher.bild) || []).entries()) {
    for (const v of rahmen.variablen) {
      alteWerte.set(JSON.stringify([i, rahmen.name, v.zeile, v.label]), JSON.stringify(rahmen.vars[v.name]));
    }
  }
  for (const [i, rahmen] of ((schritt && schritt.bild) || []).entries()) {
    for (const v of rahmen.variablen) {
      if (!v.zeile) continue;
      if (!zeilen.has(v.zeile)) zeilen.set(v.zeile, new Map());
      const wert = rahmen.vars[v.name];
      const alt = alteWerte.get(JSON.stringify([i, rahmen.name, v.zeile, v.label]));
      zeilen.get(v.zeile).set(v.label, {
        name: v.label, typ: v.typ, wert,
        geaendert: wert !== undefined && alt !== JSON.stringify(wert),
      });
    }
  }
  const eintraege = Array.from(zeilen, ([z, vars]) => [z, Array.from(vars.values())]);
  const stil = ta.ownerDocument.defaultView.getComputedStyle(ta);
  const lh = parseFloat(stil.lineHeight) || 20;
  const oben = parseFloat(stil.paddingTop) || 0;
  const schluessel = JSON.stringify([eintraege, lh, oben]);
  if (ui.lWerteInnen.elt.dataset.schluessel === schluessel) return;
  ui.lWerteInnen.elt.dataset.schluessel = schluessel;
  const flaeche = ui.lWerte.elt.parentElement;
  flaeche.classList.toggle("le-mit-werten", eintraege.length > 0);
  ui.lWerteInnen.elt.replaceChildren();
  for (const [z, variablen] of eintraege) {
    const el = ta.ownerDocument.createElement("div");
    el.className = "le-wert";
    el.style.top = `${oben + (z - 1) * lh}px`;
    el.style.height = `${lh}px`;
    for (const v of variablen) {
      const karte = ta.ownerDocument.createElement("span");
      karte.className = "le-wert-karte" + (v.geaendert ? " le-wert-geaendert" : "") + (v.wert === undefined ? " le-wert-leer" : "");
      karte.title = `${v.typ} ${v.name} = ${laborWertText(v.wert)}`;
      const name = ta.ownerDocument.createElement("span");
      name.className = "le-wert-name";
      name.textContent = v.name;
      const typ = ta.ownerDocument.createElement("span");
      typ.className = "le-wert-typ";
      typ.textContent = v.typ;
      karte.append(typ, name);
      const zellen = Array.isArray(v.wert) ? v.wert.slice(0, 4) : [v.wert];
      for (const w of zellen) {
        const zelle = ta.ownerDocument.createElement("span");
        zelle.className = "le-wert-zelle";
        zelle.textContent = laborWertText(w);
        karte.appendChild(zelle);
      }
      if (Array.isArray(v.wert) && v.wert.length > 4) {
        const mehr = ta.ownerDocument.createElement("span");
        mehr.textContent = "…";
        karte.appendChild(mehr);
      }
      el.appendChild(karte);
    }
    ui.lWerteInnen.elt.appendChild(el);
  }
  laborEditorScroll();
}

// Randspalte und Markierungen nur neu aufbauen, wenn sich etwas geändert hat
function laborEditorAnzeige() {
  laborEditorWerte();
  const ta = ui.lEditor.elt;
  const zeilen = ta.value.split("\n").length;
  const m = laborMarkierung();
  const schluessel = [zeilen, m.gerade, m.naechste, m.fehler, m.hinweise.join(","), labor.schrift, width].join("|");
  if (schluessel === labor.anzeige) {
    return;
  }
  labor.anzeige = schluessel;
  const stil = ta.ownerDocument.defaultView.getComputedStyle(ta);
  const lh = parseFloat(stil.lineHeight) || 20;
  const oben = parseFloat(stil.paddingTop) || 0;

  // Zeilennummern (Hinweis-Zeilen hervorgehoben) und Pfeile
  const hinweis = new Set(m.hinweise);
  let html = "";
  for (let z = 1; z <= zeilen; z++) {
    html += `<div class="le-nr${hinweis.has(z) ? " le-hinweis" : ""}${z === m.fehler ? " le-fehlerzeile" : ""}">${z}</div>`;
  }
  const pfeil = (z, art) => `<div class="le-pfeil le-${art}" style="top:${oben + (z - 1) * lh + lh * 0.2}px;height:${lh * 0.6}px"></div>`;
  if (m.gerade) {
    html += pfeil(m.gerade, "gerade");
  }
  if (m.naechste && m.naechste !== m.gerade) {
    html += pfeil(m.naechste, "naechste");
  } else if (m.naechste && m.naechste === m.gerade) {
    html += `<div class="le-punkt" style="top:${oben + (m.naechste - 1) * lh + lh * 0.35}px;height:${lh * 0.3}px;width:${lh * 0.3}px"></div>`;
  }
  if (m.fehler) {
    html += pfeil(m.fehler, "fehler");
  }
  ui.lRinneInnen.elt.innerHTML = html;
  ui.lRinneInnen.elt.style.paddingTop = oben + "px";

  // Hintergrund-Balken hinter den Codezeilen
  const balken = (z, art) => `<div class="le-balken le-${art}" style="top:${oben + (z - 1) * lh}px;height:${lh}px"></div>`;
  let marken = "";
  if (m.gerade && m.gerade !== m.naechste) {
    marken += balken(m.gerade, "gerade");
  }
  if (m.naechste) {
    marken += balken(m.naechste, "naechste");
  }
  if (m.fehler) {
    marken += balken(m.fehler, "fehler");
  }
  ui.lMarken.elt.innerHTML = marken;
  laborEditorScroll();

  // die nächste Zeile (oder den Fehler) in den sichtbaren Bereich holen
  const ziel = m.fehler || m.naechste || m.gerade;
  const merk = `${ziel}|${labor.schritt}|${labor.lauf ? labor.lauf.schritte.length > 0 : ""}`;
  if (ziel && merk !== labor.zuletztGescrollt) {
    labor.zuletztGescrollt = merk;
    const y = oben + (ziel - 1) * lh;
    if (y < ta.scrollTop + lh || y > ta.scrollTop + ta.clientHeight - 2 * lh) {
      ta.scrollTop = Math.max(0, y - ta.clientHeight / 3);
    }
  }
}

// -----------------------------------------------------------------------------
// Ausführen, Schritte, Prüfen
// -----------------------------------------------------------------------------
function laborStarten() {
  labor.lauf = new CppLauf(ui.lEditor.value(), ui.lEingabe.value());
  labor.schritt = 0;
  labor.auto = false;
  labor.geaendert = false;
  labor.anzeige = "";
  labor.zuletztGescrollt = -1;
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
  if (!labor.lauf || labor.geaendert) {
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
  laborLetzteLogik = performance.now();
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
      const syntax = pr.lauf.fehler && pr.lauf.fehler.art === "syntax";
      if (pr.lauf.fehler) {
        e = { ok: false, text: `${syntax ? "Fehler beim Übersetzen" : "Laufzeitfehler"} (Zeile ${pr.lauf.fehler.zeile}): ${pr.lauf.fehler.message}` };
      } else {
        e = t.pruefe(pr.lauf.ausgabe());
      }
      pr.ergebnisse.push(Object.assign({ name: t.name, eingabe: t.eingabe }, e));
      pr.lauf = null;
      pr.i++;
      if (pr.i >= pr.tests.length || syntax) {
        pr.fertig = true;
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
  return [ui.lAufgabe, ui.lIeee, ui.lBox, ui.lAbdocken, ui.lEingabe, ui.lStart, ui.lPruefen, ui.lVorlage, ui.lKleiner, ui.lGroesser, ui.lAnfang, ui.lZurueck, ui.lWeiter, ui.lEnde, ui.lAuto, ui.lRegler];
}

function aktualisiereLaborUi(an) {
  if (laborEditorFenster && (laborEditorFenster.closed || !an)) laborEditorAndocken();
  if (laborEditorFenster) {
    laborEditorFenster.document.documentElement.className = document.documentElement.className + " editor-fenster";
  }
  beschrifte(ui.lAbdocken, laborEditorFenster ? "↙ Andocken" : "↗ Abdocken");
  for (const el of laborUiElemente()) {
    zeige(el, an);
  }
  if (!an) {
    return;
  }
  const n = laborSchritte();
  const hat = !!labor.lauf && n > 0 && !labor.geaendert;
  sperre(ui.lAnfang, !hat || labor.schritt === 0);
  sperre(ui.lZurueck, !hat || labor.schritt === 0);
  sperre(ui.lWeiter, !hat || labor.schritt >= n - 1);
  sperre(ui.lEnde, !hat || labor.schritt >= n - 1);
  sperre(ui.lRegler, !hat);
  sperre(ui.lKleiner, labor.schrift <= LABOR_SCHRIFT_MIN);
  sperre(ui.lGroesser, labor.schrift >= LABOR_SCHRIFT_MAX);
  beschrifte(ui.lAuto, labor.auto ? "■" : "▶▶");
  const max = String(Math.max(0, n - 1));
  if (ui.lRegler.elt.max !== max) {
    ui.lRegler.elt.max = max;
  }
  if (Number(ui.lRegler.value()) !== labor.schritt) {
    ui.lRegler.value(labor.schritt);
  }
  sperre(ui.lPruefen, !!(labor.pruefung && !labor.pruefung.fertig));
  zeige(ui.lIeee, laborAufgabe().ieee !== undefined);
  laborEditorAnzeige();
}

// -----------------------------------------------------------------------------
// Zeichnen
// -----------------------------------------------------------------------------
function zeichneLabor() {
  zeichneLaborAufgabe();
  zeichneLaborCodePanel();
  zeichneLaborSpeicher();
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
  // Hinweis-Kasten (z. B. Rundung bei IEEE 754) unten im Feld
  let kastenH = 0;
  if (a.hinweis) {
    const knopfB = a.ieee !== undefined ? 164 : 0;
    textSize(12);
    const hz = umbrechen(a.hinweis, b - 24 - knopfB).slice(0, 3);
    kastenH = hz.length * 12 * 1.42 + 14;
    const ky = p.y + p.h - 10 - kastenH;
    noStroke();
    fill(...hell(FARBE.senf, 0.82));
    rect(x - 6, ky, b + 12, kastenH, 6);
    fill(...FARBE.senf);
    rect(x - 6, ky, 4, kastenH, 6, 0, 0, 6);
    absatz(hz.join("\n"), x + 6, ky + 7, b - 24 - knopfB + 40, 12, FARBE.text);
    if (knopfB) {
      setzePos(ui.lIeee, x + b - knopfB + 6, ky + kastenH / 2 - 14, 150);
    }
    kastenH += 6;
  }
  textSize(13);
  const zeilenText = umbrechen(a.text, b);
  const tippZeilen = a.tipp ? umbrechen("Tipp: " + a.tipp, b).slice(0, 2) : [];
  const platz = p.y + p.h - y - 10 - kastenH - tippZeilen.length * 12 * 1.42 - (tippZeilen.length ? 4 : 0);
  const maxZeilen = Math.max(1, Math.floor(platz / (13 * 1.42)));
  const anzeigen = zeilenText.length > maxZeilen ? zeilenText.slice(0, maxZeilen - 1).concat([kuerze(zeilenText[maxZeilen - 1] + " …", b)]) : zeilenText;
  absatz(anzeigen.join("\n"), x, y, b + 40, 13, FARBE.text);
  if (tippZeilen.length) {
    absatz(tippZeilen.join("\n"), x, p.y + p.h - 10 - kastenH - tippZeilen.length * 12 * 1.42, b + 40, 12, FARBE.blass);
  }
}

function zeichneLaborCodePanel() {
  const p = P_L_CODE;
  panel(p);
  noStroke();
  textFont(SCHRIFT);
  if (laborEditorFenster && !laborEditorFenster.closed) {
    fill(...FARBE.blass);
    textSize(15);
    textAlign(CENTER, CENTER);
    text("Der Editor ist in einem eigenen Fenster geöffnet.", L_EDITOR.x + L_EDITOR.w / 2, L_EDITOR.y + L_EDITOR.h / 2 - 12);
    textSize(12);
    text("Mit „Andocken“ kehrt er hierher zurück.", L_EDITOR.x + L_EDITOR.w / 2, L_EDITOR.y + L_EDITOR.h / 2 + 14);
  }
  // Schriftgröße
  fill(...FARBE.grau);
  textSize(12);
  textAlign(RIGHT, CENTER);
  text("Schrift", 540, p.y + KOPF_H / 2 + 1);
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  text(`${Math.round(labor.schrift * 100)} %`, 616, p.y + KOPF_H / 2 + 1);
  textStyle(NORMAL);
  // Eingabe
  fill(...FARBE.grau);
  textStyle(BOLD);
  textSize(13);
  textAlign(LEFT, CENTER);
  text("Eingabe (cin)", 40, 351);
  textStyle(NORMAL);
  fill(...FARBE.blass);
  textSize(10.5);
  text("mit Leerzeichen trennen", 40, 367);

  zeichneLaborStatus();

  // Schrittanzeige rechts neben dem Regler
  const l = labor.lauf;
  const n = laborSchritte();
  fill(...FARBE.grau);
  textSize(12);
  textAlign(RIGHT, CENTER);
  let info = "noch nicht ausgeführt";
  if (l && l.fehler && l.fehler.art === "syntax") {
    info = "nicht übersetzbar";
  } else if (l && labor.geaendert) {
    info = "neu ausführen";
  } else if (l) {
    info = `Schritt ${(labor.schritt + 1).toLocaleString("de-DE")} von ${n.toLocaleString("de-DE")}${l.fertig ? "" : " …"}`;
  }
  text(info, p.x + p.w - 16, L_STEUER_Y + 17);
}

// Meldungszeile unter dem Editor
function zeichneLaborStatus() {
  const x = L_EDITOR.x;
  const b = L_EDITOR.w;
  const y = L_STATUS_Y;
  const l = labor.lauf;
  let txt = null;
  let farbe = FARBE.grau;
  let flaeche = null;
  let fett = false;
  if (l && labor.geaendert) {
    txt = "Code geändert – neu ausführen (Strg+Enter), damit der Ablauf wieder zum Quelltext passt.";
    farbe = FARBE.akzent;
    fett = true;
  } else if (l && l.fehler && l.fehler.art === "syntax") {
    txt = `Fehler beim Übersetzen${l.fehler.zeile ? ` in Zeile ${l.fehler.zeile}` : ""}: ${l.fehler.message}`;
    farbe = FARBE.akzent;
    flaeche = FARBE.rotFlaeche;
    fett = true;
  } else if (l) {
    const s = l.schritte[labor.schritt];
    if (s && s.art === "fehler") {
      txt = `Fehler in Zeile ${s.zeile}: ${s.text}`;
      farbe = FARBE.akzent;
      flaeche = FARBE.rotFlaeche;
      fett = true;
    } else if (s && s.art === "fertig") {
      txt = "Programm beendet.";
      flaeche = FARBE.gruenFlaeche;
      farbe = FARBE.gruen;
      fett = true;
    } else if (s && (s.art === "aufruf" || s.art === "rueckgabe")) {
      txt = s.text;
      flaeche = FARBE.flaeche2;
    } else if (l.gekuerzt && labor.schritt >= laborSchritte() - 1) {
      txt = l.fertig
        ? `Aufgezeichnet sind die ersten ${laborSchritte().toLocaleString("de-DE")} von ${l.anzahl.toLocaleString("de-DE")} Schritten. Die Ausgabe in der Konsole ist vollständig.`
        : `läuft … ${l.anzahl.toLocaleString("de-DE")} Schritte`;
      farbe = FARBE.senf;
    }
  }
  noStroke();
  if (txt) {
    textFont(SCHRIFT);
    textSize(12.5);
    const zl = umbrechen(txt, b - 24).slice(0, 2);
    if (flaeche) {
      fill(...flaeche);
      rect(x, y, b, 36, 6);
    }
    absatz(zl.join("\n"), x + 12, y + (zl.length === 1 ? 10 : 2), b - 24 + 40, 12.5, farbe, fett);
    return;
  }
  // Legende der Markierungen im Editor
  textFont(SCHRIFT);
  textSize(12);
  textAlign(LEFT, CENTER);
  zeilenPfeil(x + 2, y + 18, FARBE.senf, false);
  fill(...FARBE.grau);
  noStroke();
  text("gerade ausgeführt", x + 30, y + 18);
  zeilenPfeil(x + 160, y + 18, FARBE.akzent, false);
  fill(...FARBE.grau);
  noStroke();
  text("als Nächstes", x + 188, y + 18);
  fill(...FARBE.blass);
  textAlign(RIGHT, CENTER);
  text(l ? "← → Schritt · Leertaste abspielen" : "„Ausführen“, dann Schritt für Schritt mit ← →", x + b, y + 18);
}

// --- Speicher ----------------------------------------------------------------------
function zeichneLaborSpeicher() {
  const p = P_L_SPEICHER;
  panel(p);
  noStroke();
  fill(...FARBE.blass);
  textFont(SCHRIFT);
  textSize(12);
  textAlign(RIGHT, CENTER);
  text("? = noch kein Wert · gelb = gerade geändert", p.x + p.w - 16, p.y + KOPF_H / 2 + 1);
  const b = { x: p.x + 18, y: p.y + KOPF_H + 12, w: p.w - 36, h: p.h - KOPF_H - 24 };
  const l = labor.lauf;
  if (!l) {
    absatz(
      "Schreibe links dein Programm und klicke auf „▶ Ausführen“.\n\nIm Quelltext erscheinen dann zwei Pfeile: gelb = diese Zeile wurde gerade ausgeführt, rot = diese Zeile ist als Nächstes dran. Hier siehst du dazu den Speicher: alle Variablen mit ihren Werten, Schritt für Schritt – mit ◀ ▶ (oder den Pfeiltasten) auch rückwärts.",
      b.x + 8,
      b.y + 6,
      b.w - 16,
      14,
      FARBE.grau
    );
    return;
  }
  if (l.fehler && l.fehler.art === "syntax") {
    absatz(
      "Das Programm lässt sich nicht übersetzen – deshalb gibt es noch keinen Speicher. Die Fehlerzeile ist im Quelltext rot markiert.\n\nTipp: Oft liegt der Fehler in der Zeile davor (z. B. ein fehlendes ; oder eine fehlende Klammer).",
      b.x + 8,
      b.y + 6,
      b.w - 16,
      14,
      FARBE.grau
    );
    return;
  }
  if (labor.geaendert) {
    absatz("Der Code wurde geändert. Führe ihn neu aus, um den Speicher zu sehen.", b.x + 8, b.y + 6, b.w - 16, 14, FARBE.grau);
    return;
  }
  const s = l.schritte[labor.schritt];
  const vorher = labor.schritt > 0 ? l.schritte[labor.schritt - 1] : null;
  if (s) {
    zeichneLaborStack(s.bild, vorher ? vorher.bild : null, b.x, b.y, b.w, b.h);
  }
}

// --- Konsole -----------------------------------------------------------------------
function zeichneLaborKonsole() {
  const p = P_L_KONSOLE;
  panel(p);
  const l = labor.lauf;
  const n = laborSchritte();
  const kx = p.x + 14;
  const ky = p.y + KOPF_H + 10;
  const kb = p.w - 28;
  const kh = p.h - KOPF_H - 24;
  noStroke();
  fill(...(dunkelModus ? [12, 12, 11] : [29, 29, 28]));
  rect(kx, ky, kb, kh, 8);
  if (!l || (l.fehler && l.fehler.art === "syntax") || labor.geaendert) {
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
  if (segmente.some((seg) => seg.ein)) {
    fill(...FARBE.blass);
    textFont(SCHRIFT);
    textSize(11);
    textAlign(RIGHT, CENTER);
    text("gelb = deine Eingabe (cin)", p.x + p.w - 16, p.y + KOPF_H / 2 + 1);
  }
  // in Zeilen zerlegen (Eingaben markieren) und wie im Terminal umbrechen
  textFont(MONO);
  textSize(12.5);
  const spalten = Math.max(10, Math.floor((kb - 20) / textWidth("M")));
  const zh = 17;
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
    const letzte = Math.max(0, anzeigen.length - 1);
    let tx = kx + 10;
    for (const t of anzeigen[letzte] || []) {
      tx += textWidth(t.text);
    }
    fill(236, 232, 224);
    rect(Math.min(tx, kx + kb - 14), ky + 8 + letzte * zh + 1, 7, 14);
  }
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
  if (l && labor.geaendert) {
    absatz("Nach dem nächsten Ausführen erscheinen hier wieder Hinweise zum Programmierstil.", x, y, b, 12, FARBE.grau);
    return;
  }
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
