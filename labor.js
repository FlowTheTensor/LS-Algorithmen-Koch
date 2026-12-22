// =============================================================================
//  labor.js – Modus „Code-Labor“: eigener C++-Code Schritt für Schritt
// =============================================================================
//  Links:  Aufgabe und der Editor. Der Ablauf wird direkt im Quellcode
//          angezeigt: gelb = Zeile wurde gerade ausgeführt, rot = als Nächstes.
//          Darunter Meldungen und die Schrittsteuerung.
//  Rechts: Konsole und Prüfung bzw. Hinweise
//  Ausführung: labor-interpreter.js (CppLauf), Aufgaben: labor-aufgaben.js
// =============================================================================

const P_L_AUFGABE = { x: 24, y: 84, w: 1552, h: 196, titel: "Aufgabe" };
const P_L_CODE = { x: 24, y: 296, w: 1080, h: 588, titel: "Quellcode (C++)" };
const P_L_KONSOLE = { x: 1120, y: 296, w: 456, h: 282, titel: "Konsole" };
const P_L_PRUEF = { x: 1120, y: 594, w: 456, h: 290, titel: "Hinweise" };

// Lage der Teile im Quellcode-Panel
const L_EDITOR = { x: 40, y: 386, w: 1048, h: 400 };
let L_STATUS_Y = 794;
let L_STEUER_Y = 838;

function laborLayoutAnpassen() {
  if (!ui.lBox || !S) return;
  const extra = Math.max(-160, Math.floor(height / S - H));
  L_EDITOR.h = 400 + extra;
  L_STATUS_Y = 794 + extra;
  L_STEUER_Y = 838 + extra;
  P_L_CODE.h = 588 + extra;
  const oben = Math.floor(extra / 2);
  P_L_KONSOLE.h = 282 + oben;
  P_L_PRUEF.y = 594 + oben;
  P_L_PRUEF.h = 290 + extra - oben;
  ui.lBox._pos.h = L_EDITOR.h;
  for (const el of [ui.lAnfang, ui.lZurueck, ui.lWeiter, ui.lEnde, ui.lAuto]) {
    if (el) el._pos.y = L_STEUER_Y;
  }
  if (ui.lRegler) ui.lRegler._pos.y = L_STEUER_Y + 7;
}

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
let laborSchriftAnzeige = null;
let laborSchriftTimer = null;
let laborRadSumme = 0;
let laborRadZeit = 0;
let laborEditorEltern = null;
let laborFensterSteuerung = null;
let laborLetzteLogik = 0;

// Eigener Verlauf erfasst auch Ergänzungen, die der Editor selbst einfügt.
const laborVerlauf = { eintraege: [], index: 0, gruppe: null, anwendung: false };

function laborVerlaufBild() {
  const ta = ui.lEditor.elt;
  return { text: ta.value, start: ta.selectionStart, ende: ta.selectionEnd };
}

function laborVerlaufStart() {
  laborKlammerHoverEnde();
  laborVerlauf.eintraege = [laborVerlaufBild()];
  laborVerlauf.index = 0;
  laborVerlauf.gruppe = null;
  laborVorschlagSchliessen();
}

function laborVerlaufMerken() {
  const v = laborVerlauf;
  const bild = laborVerlaufBild();
  if (v.eintraege[v.index] && v.eintraege[v.index].text === bild.text) {
    v.eintraege[v.index] = bild;
  }
}

function laborVerlaufErfassen(ev) {
  const v = laborVerlauf;
  if (v.anwendung) return;
  const bild = laborVerlaufBild(), alt = v.eintraege[v.index];
  if (!alt) { laborVerlaufStart(); return; }
  if (alt.text === bild.text) return;
  const jetzt = performance.now();
  const art = ev.inputType || "";
  const zusammen = art === "insertText" && ev.data && ev.data.length === 1 &&
    v.gruppe && v.gruppe.art === art && jetzt - v.gruppe.zeit < 750 &&
    alt.start === alt.ende && alt.start === v.gruppe.cursor && v.index > 0;
  v.eintraege.splice(v.index + 1);
  if (zusammen) v.eintraege[v.index] = bild;
  else {
    v.eintraege.push(bild);
    v.index++;
    if (v.eintraege.length > 200) { v.eintraege.shift(); v.index--; }
  }
  v.gruppe = art === "insertText" && ev.data && /\w/.test(ev.data)
    ? { art, zeit: jetzt, cursor: bild.start } : null;
}

function laborVerlaufGehe(richtung) {
  const v = laborVerlauf;
  const index = v.index + richtung;
  if (index < 0 || index >= v.eintraege.length) return;
  const bild = v.eintraege[index], ta = ui.lEditor.elt;
  v.index = index;
  v.gruppe = null;
  v.anwendung = true;
  ta.value = bild.text;
  ta.setSelectionRange(bild.start, bild.ende);
  ta.dispatchEvent(new Event("input", { bubbles: true }));
  v.anwendung = false;
  laborVorschlagSchliessen();
}

function laborVerlaufTaste(ev) {
  if (!(ev.ctrlKey || ev.metaKey) || ev.altKey) return false;
  const taste = ev.key.toLowerCase();
  if (taste !== "z" && taste !== "y") return false;
  ev.preventDefault();
  laborVerlaufGehe(taste === "y" || ev.shiftKey ? 1 : -1);
  return true;
}

function laborEditorAndocken() {
  const fenster = laborEditorFenster;
  if (laborFensterSteuerung && fenster) fenster.clearInterval(laborFensterSteuerung.timer);
  laborFensterSteuerung = null;
  if (ui.lFensterKonsole) {
    ui.lFensterKonsole.remove();
    ui.lFensterKonsole = null;
  }
  ui.lWerte.elt.parentElement.classList.remove("le-fensterkonsole");
  if (labor.lauf && labor.lauf.wartet) {
    labor.lauf = null;
    labor.auto = false;
    labor.schritt = 0;
  }
  if (laborSchriftAnzeige) laborSchriftAnzeige.remove();
  laborSchriftAnzeige = null;
  laborEditorFenster = null;
  if (laborEditorEltern && ui.lBox.elt.parentNode !== laborEditorEltern) {
    laborEditorEltern.appendChild(ui.lBox.elt);
  }
  laborEditorEltern = null;
  laborKlammerHoverEnde();
  laborVorschlagSchliessen();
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
  laborKlammerHoverEnde();
  laborVorschlagSchliessen();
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
  const logo = doc.createElement("img");
  logo.src = new URL(LOGO_PFAD, location.href).href; // das neue Fenster hat keine eigene Adresse
  logo.alt = "Logo der Jakob-Preh-Schule";
  logo.className = "editor-fenster-logo";
  leiste.appendChild(logo);
  const symbol = doc.createElement("link");
  symbol.rel = "icon";
  symbol.href = logo.src;
  doc.head.appendChild(symbol);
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
  const konsole = doc.createElement("section");
  konsole.className = "editor-fenster-konsole";
  ui.lFensterKonsole = konsole;
  const ausgabe = doc.createElement("pre");
  ausgabe.className = "editor-fenster-ausgabe";
  ausgabe.setAttribute("aria-label", "Konsolenausgabe");
  ausgabe.textContent = "(Ausgabe des Programms)";
  const formular = doc.createElement("form");
  formular.className = "editor-fenster-eingabe";
  const eingabe = doc.createElement("input");
  eingabe.type = "text";
  eingabe.autocomplete = "off";
  eingabe.placeholder = "Warten auf cin …";
  eingabe.setAttribute("aria-label", "Eingabe für cin");
  eingabe.disabled = true;
  const senden = doc.createElement("button");
  senden.type = "submit";
  senden.textContent = "Eingabe ↵";
  senden.disabled = true;
  formular.append(eingabe, senden);
  formular.addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (!labor.lauf || !labor.lauf.eingabeHinzufuegen(eingabe.value)) return;
    eingabe.value = "";
    const vorher = labor.schritt;
    labor.lauf.weiter(20000);
    // Nach der Eingabe am nächsten Schritt fortsetzen. Der nächste
    // cin-Halt wird beim Durchgehen der Schleife erreicht.
    labor.schritt = Math.min(vorher + 1, Math.max(0, laborSchritte() - 1));
    labor.anzeige = "";
    laborFensterAktualisieren();
  });
  konsole.append(ausgabe, formular);
  ui.lWerte.elt.parentElement.classList.add("le-fensterkonsole");
  ui.lWerte.elt.prepend(konsole);
  laborFensterSteuerung = { anfang, zurueck, weiter, ende, auto, regler, status, ausgabe, eingabe, senden, timer: null, konsolenStand: null };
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
  laborEditorScroll();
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
  const lauf = labor.lauf;
  const stand = lauf && !labor.geaendert ? lauf.schritte[labor.schritt] : null;
  const eingabeJetzt = !!(lauf && lauf.wartet && stand && stand.art === "warte" && !labor.geaendert);
  const text = labor.geaendert ? "Code geändert · neu ausführen" : eingabeJetzt ? "Wartet auf cin" : hat ? `Schritt ${labor.schritt + 1} / ${n}` : "Noch nicht ausgeführt";
  if (s.status.textContent !== text) s.status.textContent = text;
  if (ui.lFensterKonsole) {
    ui.lFensterKonsole.classList.toggle("wartet", eingabeJetzt);
  }
  s.eingabe.disabled = s.senden.disabled = !eingabeJetzt;
  s.eingabe.placeholder = eingabeJetzt ? "Wert für cin eingeben …" : "Warten auf cin …";
  const ende = !!(stand && labor.schritt >= laborSchritte() - 1 && lauf.fertig);
  const signatur = `${stand ? labor.schritt : -1}|${ende}|${stand ? stand.konsole.n : 0}|${stand ? stand.konsole.len : 0}`;
  if (signatur !== s.konsolenStand || s.konsolenLauf !== lauf) {
    s.konsolenStand = signatur;
    s.konsolenLauf = lauf;
    const segmente = stand ? (ende ? lauf.konsole() : lauf.konsoleBei(stand.konsole)) : [];
    s.ausgabe.replaceChildren();
    if (!segmente.length) s.ausgabe.textContent = "(Ausgabe des Programms)";
    for (const seg of segmente) {
      const teil = s.ausgabe.ownerDocument.createElement("span");
      if (seg.ein) teil.className = "editor-fenster-cin-wert";
      teil.textContent = seg.text;
      s.ausgabe.appendChild(teil);
    }
    s.ausgabe.scrollTop = s.ausgabe.scrollHeight;
  }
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
  ui.lAbdocken = platziere(createButton("↗ Abdocken"), 870, 300, 112, "klein");
  ui.lAbdocken.attribute("title", "Editor in einem eigenen Browserfenster öffnen");
  ui.lAbdocken.elt.addEventListener("click", () => {
    if (laborEditorFenster && !laborEditorFenster.closed) laborEditorAndocken();
    else laborEditorAbdocken();
    ui.lAbdocken.elt.blur();
  });
  ui.lVorlage = platziere(createButton("↺ Reset"), 990, 300, 96, "klein");
  ui.lVorlage.attribute("title", "Editor leeren und mit dem Grundgerüst neu beginnen");
  ui.lVorlage.mousePressed(() => {
    if (window.confirm("Deinen Code für diese Aufgabe löschen und mit der Vorlage neu beginnen?")) {
      laborVerlaufMerken();
      ui.lEditor.value(LABOR_VORLAGE);
      ui.lEditor.elt.dispatchEvent(new Event("input", { bubbles: true }));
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
  ui.lStart = platziere(createButton("▶ Ausführen"), 790, 340, 168, "primaer");
  ui.lStart.attribute("title", "Programm übersetzen und ausführen (Strg+Enter)");
  ui.lStart.mousePressed(() => {
    laborStarten();
    ui.lStart.elt.blur();
  });
  ui.lPruefen = platziere(createButton("✓ Prüfen"), 970, 340, 116, "dunkel");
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
  ui.lKlammern = createDiv("").addClass("le-klammer-marken").parent(flaeche);
  ui.lKlammern.elt.setAttribute("aria-hidden", "true");
  ui.lBedingung = createDiv("").addClass("le-bedingung").parent(flaeche);
  ui.lBedingungInnen = createSpan("").addClass("le-bedingung-wert").parent(ui.lBedingung);
  ui.lBedingungInnen.elt.setAttribute("role", "status");
  ui.lWerte = createDiv("").addClass("le-werte").parent(flaeche);
  ui.lWerteInnen = createDiv("").addClass("le-werte-innen").parent(ui.lWerte);
  // Schullogo als dezentes Wasserzeichen unten rechts (liegt unter dem Text)
  ui.lLogo = createImg(LOGO_PFAD, "").addClass("le-logo").parent(flaeche);
  ui.lLogo.attribute("aria-hidden", "true");
  ui.lEditor = createElement("textarea").addClass("le-text").parent(flaeche);
  ui.lEditor.attribute("spellcheck", "false");
  ui.lEditor.attribute("autocomplete", "off");
  ui.lEditor.attribute("wrap", "off");
  ui.lEditor.attribute("aria-label", "C++-Quellcode");
  ui.lEditor.elt.addEventListener("beforeinput", (ev) => {
    if (ev.inputType === "historyUndo" || ev.inputType === "historyRedo") {
      ev.preventDefault();
      laborVerlaufGehe(ev.inputType === "historyUndo" ? -1 : 1);
    } else laborVerlaufMerken();
  });
  ui.lEditor.elt.addEventListener("input", laborVerlaufErfassen);
  ui.lEditor.elt.addEventListener("input", laborKlammerHoverEnde);
  ui.lEditor.elt.addEventListener("input", laborCodeGeaendert);
  ui.lEditor.elt.addEventListener("input", (ev) => {
    if (!ev.isComposing) laborVorschlaegeAnzeigen();
  });
  ui.lEditor.elt.addEventListener("compositionend", laborVorschlaegeAnzeigen);
  ui.lEditor.elt.addEventListener("blur", laborVorschlagSchliessen);
  ui.lEditor.elt.addEventListener("click", laborVorschlagSchliessen);
  ui.lEditor.elt.addEventListener("scroll", () => {
    laborKlammerHoverEnde();
    laborVorschlagSchliessen();
    laborEditorScroll();
  });
  ui.lEditor.elt.addEventListener("keydown", laborEditorTaste);
  ui.lEditor.elt.addEventListener("pointermove", laborKlammerHover);
  ui.lEditor.elt.addEventListener("pointerleave", laborKlammerHoverEnde);
  // Auch über der Zeilennummernspalte lässt sich der Editor scrollen.
  ui.lBox.elt.addEventListener("wheel", (ev) => {
    const ta = ui.lEditor.elt;
    if (!ev.ctrlKey && ev.target.closest(".editor-fenster-konsole")) return;
    if (ev.ctrlKey) {
      ev.preventDefault();
      const jetzt = performance.now();
      if (jetzt - laborRadZeit > 250) laborRadSumme = 0;
      laborRadZeit = jetzt;
      const faktor = ev.deltaMode === 1 ? 20 : ev.deltaMode === 2 ? ta.clientHeight : 1;
      laborRadSumme += ev.deltaY * faktor;
      const schritte = Math.min(3, Math.floor(Math.abs(laborRadSumme) / 60));
      if (schritte) {
        const richtung = Math.sign(laborRadSumme);
        laborRadSumme -= richtung * schritte * 60;
        laborSchrift(labor.schrift - richtung * schritte * 0.1);
        laborSchriftEinblenden();
      }
      return;
    }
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
  laborKlammerHoverEnde();
  labor.schrift = Math.round(constrain(f, LABOR_SCHRIFT_MIN, LABOR_SCHRIFT_MAX) * 10) / 10;
  ui.lBox.elt.style.setProperty("--ed", String(labor.schrift));
  try {
    localStorage.setItem(LABOR_SPEICHER + "schrift", String(labor.schrift));
  } catch (e) {
    // kein Speicher verfügbar
  }
  labor.anzeige = "";
}

function laborSchriftEinblenden() {
  const box = ui.lBox.elt;
  if (!laborSchriftAnzeige || laborSchriftAnzeige.parentNode !== box) {
    if (laborSchriftAnzeige) laborSchriftAnzeige.remove();
    laborSchriftAnzeige = box.ownerDocument.createElement("div");
    laborSchriftAnzeige.className = "le-schriftanzeige";
    laborSchriftAnzeige.setAttribute("role", "status");
    box.appendChild(laborSchriftAnzeige);
  }
  laborSchriftAnzeige.textContent = Math.round(labor.schrift * 100) + " %";
  clearTimeout(laborSchriftTimer);
  laborSchriftTimer = setTimeout(() => {
    if (laborSchriftAnzeige) laborSchriftAnzeige.remove();
    laborSchriftAnzeige = null;
  }, 900);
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
  laborVerlaufStart();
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

// Klammerpaare für den Mauszeiger, einschließlich verschachtelter Blöcke.
let laborKlammerStand = { text: null, paare: null, spiegel: null, punkt: null, frame: false };

function laborKlammerPaare(text) {
  const paare = new Map(), stapel = [];
  const zu = { ")": "(", "]": "[", "}": "{" };
  let zustand = "code";
  for (let i = 0; i < text.length; i++) {
    const c = text[i], n = text[i + 1];
    if (zustand === "zeile") {
      if (c === "\n") zustand = "code";
    } else if (zustand === "block") {
      if (c === "*" && n === "/") { zustand = "code"; i++; }
    } else if (zustand === '"' || zustand === "'") {
      if (c === "\\") i++;
      else if (c === zustand || c === "\n") zustand = "code";
    } else if (c === "/" && n === "/") {
      zustand = "zeile"; i++;
    } else if (c === "/" && n === "*") {
      zustand = "block"; i++;
    } else if (c === '"' || c === "'") {
      zustand = c;
    } else if ("([{".includes(c)) {
      stapel.push({ c, i, tiefe: stapel.length });
    } else if (zu[c]) {
      const offen = stapel[stapel.length - 1];
      if (offen && offen.c === zu[c]) {
        stapel.pop();
        paare.set(offen.i, { partner: i, tiefe: offen.tiefe });
        paare.set(i, { partner: offen.i, tiefe: offen.tiefe });
      } else {
        stapel.length = 0;
      }
    }
  }
  return paare;
}

function laborKlammerHoverEnde() {
  const s = laborKlammerStand;
  s.punkt = null;
  s.frame = false;
  if (s.spiegel) { s.spiegel.remove(); s.spiegel = null; }
  if (ui.lKlammern) ui.lKlammern.elt.replaceChildren();
}

function laborKlammerHover(ev) {
  const s = laborKlammerStand;
  s.punkt = { x: ev.clientX, y: ev.clientY };
  if (s.frame) return;
  s.frame = true;
  const fenster = ui.lEditor.elt.ownerDocument.defaultView;
  fenster.requestAnimationFrame(() => {
    s.frame = false;
    if (s.punkt) laborKlammerMarkieren(s.punkt);
  });
}

function laborKlammerMarkieren(punkt) {
  const s = laborKlammerStand, ta = ui.lEditor.elt, doc = ta.ownerDocument;
  const stil = doc.defaultView.getComputedStyle(ta), rect = ta.getBoundingClientRect();
  const lh = parseFloat(stil.lineHeight) || 20;
  const padding = parseFloat(stil.paddingTop) || 0;
  const zeile = Math.floor((punkt.y - rect.top - padding + ta.scrollTop) / lh);
  if (zeile < 0 || punkt.x < rect.left || punkt.x > rect.right - (parseFloat(stil.paddingRight) || 0)) {
    laborKlammerHoverEnde(); return;
  }
  if (s.text !== ta.value) {
    s.text = ta.value;
    s.paare = laborKlammerPaare(s.text);
  }
  if (!s.spiegel || s.spiegel.ownerDocument !== doc) {
    if (s.spiegel) s.spiegel.remove();
    s.spiegel = doc.createElement("div");
    s.spiegel.setAttribute("aria-hidden", "true");
    doc.body.appendChild(s.spiegel);
  }
  const spiegel = s.spiegel;
  Object.assign(spiegel.style, {
    position: "fixed", visibility: "hidden", pointerEvents: "none", whiteSpace: "pre",
    left: rect.left - ta.scrollLeft + "px", top: rect.top - ta.scrollTop + "px",
    margin: "0", border: "0", padding: stil.padding, font: stil.font,
    fontFamily: stil.fontFamily, fontSize: stil.fontSize, fontWeight: stil.fontWeight,
    lineHeight: stil.lineHeight, letterSpacing: stil.letterSpacing, tabSize: stil.tabSize,
  });
  if (spiegel.textContent !== ta.value + "\u200b") spiegel.textContent = ta.value + "\u200b";
  const text = ta.value, knoten = spiegel.firstChild;
  let anfang = 0;
  for (let z = 0; z < zeile; z++) {
    const umbruch = text.indexOf("\n", anfang);
    if (umbruch < 0) { ui.lKlammern.elt.replaceChildren(); return; }
    anfang = umbruch + 1;
  }
  const umbruch = text.indexOf("\n", anfang);
  let links = anfang, rechts = umbruch < 0 ? text.length : umbruch;
  const zeichenRect = (i) => {
    const r = doc.createRange();
    r.setStart(knoten, i);
    r.setEnd(knoten, i + 1);
    return r.getBoundingClientRect();
  };
  let index = -1;
  while (links < rechts) {
    const mitte = (links + rechts) >> 1;
    const r = zeichenRect(mitte);
    if (punkt.x < r.left) rechts = mitte;
    else if (punkt.x >= r.right) links = mitte + 1;
    else { index = mitte; break; }
  }
  const paar = s.paare.get(index);
  const marken = ui.lKlammern.elt;
  if (!paar) { marken.replaceChildren(); return; }
  marken.replaceChildren();
  const farben = [205, 38, 282, 155, 330];
  for (const i of [index, paar.partner]) {
    const r = zeichenRect(i);
    const nr = text.slice(0, i).split("\n").length - 1;
    const marke = doc.createElement("span");
    marke.style.setProperty("--klammer-farbton", String(farben[paar.tiefe % farben.length]));
    Object.assign(marke.style, {
      left: r.left - rect.left + "px", top: padding + nr * lh - ta.scrollTop + "px",
      width: r.width + "px", height: lh + "px",
    });
    marken.appendChild(marke);
  }
}

function laborEditorScroll() {
  const y = ui.lEditor.elt.scrollTop;
  ui.lRinneInnen.elt.style.transform = `translateY(${-y}px)`;
  ui.lMarken.elt.style.transform = `translateY(${-y}px)`;
  ui.lWerteInnen.elt.style.transform = `translateY(${-y}px)`;
  ui.lBedingungInnen.elt.style.transform = `translateY(${-y}px)`;
}

// Erkennt Zeichen in Kommentaren und Zeichenketten beim Ergänzen von Klammern.
function laborKlammerKontext(text, bis, start = -1) {
  let zustand = "code";
  let tiefe = 0;
  for (let i = 0; i < bis; i++) {
    const c = text[i], n = text[i + 1];
    if (zustand === "zeile") {
      if (c === "\n") zustand = "code";
    } else if (zustand === "block") {
      if (c === "*" && n === "/") { zustand = "code"; i++; }
    } else if (zustand === '"' || zustand === "'") {
      if (c === "\\") i++;
      else if (c === zustand || c === "\n") zustand = "code";
    } else if (c === "/" && n === "/") {
      zustand = "zeile"; i++;
    } else if (c === "/" && n === "*") {
      zustand = "block"; i++;
    } else if (c === '"' || c === "'") {
      zustand = c;
    } else if (start >= 0 && i >= start) {
      if (c === "{") tiefe++;
      if (c === "}" && --tiefe === 0) return { zustand, schluss: i };
    }
  }
  return { zustand, schluss: -1 };
}

// Tab rückt ein, Enter formatiert Blöcke, Strg+Enter führt aus
function laborEditorTaste(ev) {
  laborVerlaufMerken();
  if (laborVerlaufTaste(ev)) return;
  if (laborVorschlagTaste(ev)) return;
  const ta = ui.lEditor.elt;
  const a = ta.selectionStart;
  const e = ta.selectionEnd;
  const text = ta.value;
  const kontext = laborKlammerKontext(text, a).zustand;
  const ersetzen = (von, bis, ersatz, cursorVon, cursorBis = cursorVon) => {
    ev.preventDefault();
    ta.setRangeText(ersatz, von, bis, "preserve");
    ta.setSelectionRange(cursorVon, cursorBis);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  };
  if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) {
    ev.preventDefault();
    laborStarten();
    return;
  }
  if (!ev.ctrlKey && !ev.metaKey && !ev.altKey && kontext === "code") {
    if (ev.key === "(") {
      ersetzen(a, e, "(" + text.slice(a, e) + ")", a + 1, e + 1);
      return;
    }
    if (ev.key === ")" && a === e && text[a] === ")") {
      ev.preventDefault();
      ta.setSelectionRange(a + 1, a + 1);
      return;
    }
    if (ev.key === "Backspace" && a === e && text[a - 1] === "(" && text[a] === ")") {
      ersetzen(a - 1, a + 1, "", a - 1);
      return;
    }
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
    const zeilenStart = ta.value.lastIndexOf("\n", a - 1) + 1;
    const zeilenAnfang = text.slice(zeilenStart, a);
    const basis = zeilenAnfang.match(/^[ \t]*/)[0];
    const offen = zeilenAnfang.match(/\{[ \t]*$/);
    const rest = text.slice(e).split("\n", 1)[0];
    if (kontext === "code" && a === e && offen && /^[ \t]*(?:}|$)/.test(rest)) {
      const start = zeilenStart + offen.index;
      const schluss = laborKlammerKontext(text, text.length, start).schluss;
      const innen = basis + "    ";
      const direktZu = rest.match(/^[ \t]*}/);
      if (direktZu) {
        ersetzen(a, a + direktZu[0].length, "\n" + innen + "\n" + basis + "}", a + 1 + innen.length);
      } else {
        const zuStart = schluss >= 0 ? text.lastIndexOf("\n", schluss - 1) + 1 : -1;
        const vorhandenerBlock = zuStart > a && text.slice(zuStart, schluss) === basis;
        const zusatz = vorhandenerBlock ? "" : "\n" + basis + "}";
        ersetzen(a, e, "\n" + innen + zusatz, a + 1 + innen.length);
      }
      return;
    }
    const einzug = basis + (kontext === "code" && offen ? "    " : "");
    ersetzen(a, e, "\n" + einzug, a + 1 + einzug.length);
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
  if (s && typeof s.ergebnis === "boolean") {
    m.gerade = s.zeile;
    return m;
  }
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
let laborBedingungStand = null;
function laborEditorBedingung() {
  const ta = ui.lEditor.elt;
  const s = labor.lauf && !labor.geaendert ? labor.lauf.schritte[labor.schritt] : null;
  const ergebnis = s && typeof s.ergebnis === "boolean" ? s : null;
  if (laborBedingungStand && laborBedingungStand.schritt === ergebnis &&
      laborBedingungStand.schrift === labor.schrift && laborBedingungStand.breite === width &&
      laborBedingungStand.dokument === ta.ownerDocument) return;
  laborBedingungStand = { schritt: ergebnis, schrift: labor.schrift, breite: width, dokument: ta.ownerDocument };
  const el = ui.lBedingungInnen.elt;
  ui.lBedingung.elt.parentElement.classList.toggle("le-mit-bedingung", !!ergebnis);
  if (!ergebnis) return;
  const stil = ta.ownerDocument.defaultView.getComputedStyle(ta);
  const lh = parseFloat(stil.lineHeight) || 20;
  const oben = parseFloat(stil.paddingTop) || 0;
  el.style.top = `${oben + (ergebnis.zeile - 1) * lh}px`;
  el.style.height = lh + "px";
  el.style.lineHeight = lh + "px";
  el.classList.toggle("le-wahr", ergebnis.ergebnis);
  el.classList.toggle("le-falsch", !ergebnis.ergebnis);
  el.textContent = (ergebnis.vergleich || "") + " == " + String(ergebnis.ergebnis);
  el.title = el.textContent;
  laborEditorScroll();
}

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
  laborEditorBedingung();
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
  labor.lauf = new CppLauf(ui.lEditor.value(), laborEditorFenster ? "" : ui.lEingabe.value(), { interaktiv: !!laborEditorFenster });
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
  if (labor.lauf.wartet && labor.schritt >= laborSchritte() - 1) {
    labor.auto = false;
    return;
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
  if (labor.lauf && !labor.lauf.fertig && !labor.lauf.wartet) {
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
    } else if (labor.lauf.fertig || labor.lauf.wartet) {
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
  return [ui.lAufgabe, ui.lIeee, ui.lBox, ui.lAbdocken, ui.lEingabe, ui.lStart, ui.lPruefen, ui.lVorlage, ui.lAnfang, ui.lZurueck, ui.lWeiter, ui.lEnde, ui.lAuto, ui.lRegler];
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
