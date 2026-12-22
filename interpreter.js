// =============================================================================
//  interpreter.js – Algorithmen ausführen und als Code darstellen (ohne p5)
// =============================================================================
//  Ein Programm besteht aus Knoten (Struktogramm-Bausteinen):
//    aktion      Küchenarbeit, z. B. „Pfanne auf den Herd stellen“
//    zuw         Zuweisung, z. B. teller = teller + 1
//    ein / aus   Eingabe (z. B. vom Sensor) / Ausgabe
//    wenn        Verzweigung mit ja- und nein-Zweig
//    solange     kopfgesteuerte Schleife (while)
//    wiederhole  fußgesteuerte Schleife (do … while)
//    fuer        Zählschleife (for) mit Schrittweite -3 … +3 (nicht 0)
//    jede        Schleife über alle Elemente einer Liste (Array)
//    aufruf      Funktionsaufruf, optional mit Rückgabewert
//    rueckgabe   return
//    leer        noch nicht gefüllte Lücke
//  Ausdrücke werden als Text in C++-Schreibweise angegeben, z. B.
//  "temperatur >= 220" oder "b == \"veggie\"".
// =============================================================================

const MAX_DURCHLAEUFE = 40; // danach gilt eine Schleife als Endlosschleife

class KochFehler extends Error {
  constructor(text, art) {
    super(text);
    this.art = art || "fehler";
  }
}

// -----------------------------------------------------------------------------
// Ausdrücke
// -----------------------------------------------------------------------------
const SCHLUESSELWOERTER = new Set(["true", "false", "und", "oder", "nicht"]);

// Ausdruck in JavaScript übersetzen: Variablen werden über L("name") gelesen
function uebersetze(ausdruck) {
  let js = "";
  let i = 0;
  const s = ausdruck;
  while (i < s.length) {
    const c = s[i];
    if (c === '"') {
      const ende = s.indexOf('"', i + 1);
      js += s.slice(i, ende + 1);
      i = ende + 1;
    } else if (/[A-Za-zÄÖÜäöüß_]/.test(c)) {
      let j = i;
      while (j < s.length && /[A-Za-zÄÖÜäöüß_0-9]/.test(s[j])) {
        j++;
      }
      const wort = s.slice(i, j);
      if (SCHLUESSELWOERTER.has(wort)) {
        js += wort;
      } else {
        js += `L("${wort}")`;
      }
      i = j;
    } else {
      js += c;
      i++;
    }
  }
  return js;
}

const ausdrucksSpeicher = {};
function werte(ausdruck, z) {
  if (!ausdrucksSpeicher[ausdruck]) {
    ausdrucksSpeicher[ausdruck] = new Function("L", `"use strict"; return (${uebersetze(ausdruck)});`);
  }
  let gleitpunkt = /\d\.\d/.test(ausdruck.replace(/"[^"]*"/g, ""));
  const wert = ausdrucksSpeicher[ausdruck]((name) => {
    if (istGleitpunkt(leseTyp(z, name))) {
      gleitpunkt = true;
    }
    const w = leseVariable(z, name);
    if (Array.isArray(w) && arrayTyp(leseTyp(z, name))) {
      // Array: Zugriff außerhalb der Grenzen ist in C++ ein schwerer Fehler
      return new Proxy(w, {
        get(ziel, schluessel) {
          if (typeof schluessel === "string" && /^-?\d+$/.test(schluessel)) {
            const i = parseInt(schluessel, 10);
            if (i < 0 || i >= ziel.length) {
              throw new KochFehler(`${name}[${i}] gibt es nicht – ein Array mit ${ziel.length} Elementen hat nur die Indizes 0 bis ${ziel.length - 1}.`);
            }
          }
          return ziel[schluessel];
        },
      });
    }
    return w;
  });
  // Ganzzahl-Division wie in C++ (int / int): nur wenn keine Gleitpunktzahl beteiligt ist
  return typeof wert === "number" && !Number.isInteger(wert) && ausdruck.indexOf("/") >= 0 && !gleitpunkt ? Math.trunc(wert) : wert;
}

// -----------------------------------------------------------------------------
// Datentypen: intern C++-Namen, im Struktogramm / PAP deutsche Namen
// -----------------------------------------------------------------------------
const TYPNAMEN = {
  int: "Ganzzahl",
  long: "Ganzzahl",
  short: "Ganzzahl",
  double: "Gleitpunktzahl",
  float: "Gleitpunktzahl",
  bool: "Wahrheitswert",
  char: "Zeichen",
  string: "Zeichenkette",
};
const TYPNAMEN_MEHRZAHL = {
  Ganzzahl: "Ganzzahlen",
  Gleitpunktzahl: "Gleitpunktzahlen",
  Wahrheitswert: "Wahrheitswerten",
  Zeichen: "Zeichen",
  Zeichenkette: "Zeichenketten",
};
// „jede Ganzzahl“, „jeden Wahrheitswert“, „jedes Zeichen“
const JEDE = { Ganzzahl: "jede", Gleitpunktzahl: "jede", Zeichenkette: "jede", Wahrheitswert: "jeden", Zeichen: "jedes" };

function typName(typ) {
  const t = String(typ || "int").trim();
  const liste = t.match(/^vector\s*<\s*(.+?)\s*>$/);
  if (liste) {
    const innen = typName(liste[1]);
    return `Liste von ${TYPNAMEN_MEHRZAHL[innen] || innen}`;
  }
  const feld = t.match(/^(\w+)\[(\d+)\]$/);
  if (feld) {
    return `${TYPNAMEN[feld[1]] || feld[1]}-Array[${feld[2]}]`;
  }
  return TYPNAMEN[t] || t;
}
// C++-Array: „int[8]“ → { grund: "int", n: 8 }
function arrayTyp(typ) {
  const m = String(typ || "").match(/^(\w+)\[(\d+)\]$/);
  return m ? { grund: m[1], n: parseInt(m[2], 10) } : null;
}
function istGleitpunkt(typ) {
  return typ === "double" || typ === "float";
}
function istGanzzahl(typ) {
  return typ === "int" || typ === "long" || typ === "short";
}
// Funktionskopf im Struktogramm / PAP: „Funktion backzeitBerechnen(Ganzzahl belag) : Ganzzahl“
function funktionKopf(f, mitWort) {
  const params = f.params.map((p) => `${p.ref ? "Referenz auf " : ""}${typName(p.typ)} ${p.name}`).join(", ");
  const rueck = f.typ === "void" ? "" : ` : ${typName(f.typ)}`;
  return `${mitWort === false ? "" : "Funktion "}${f.name}(${params})${rueck}`;
}

// Darstellung im Struktogramm / PAP – sprachneutral statt C++:
// ≥ ≤ ≠, Vergleich mit = (statt ==), und / oder (statt && / ||)
function schoen(ausdruck) {
  return String(ausdruck)
    .replace(/>=/g, "≥")
    .replace(/<=/g, "≤")
    .replace(/!=/g, "≠")
    .replace(/==/g, "=")
    .replace(/\s*&&\s*/g, " und ")
    .replace(/\s*\|\|\s*/g, " oder ");
}

// Zuweisungspfeil im Struktogramm / PAP (C++: =, SCL: :=)
const PFEIL = "←";

// Darstellung in SCL: Variablen mit #, = statt ==, <> statt !=, 'Text'
function sclAusdruck(ausdruck) {
  let out = "";
  let i = 0;
  const s = String(ausdruck);
  while (i < s.length) {
    const c = s[i];
    if (c === '"') {
      const ende = s.indexOf('"', i + 1);
      out += "'" + s.slice(i + 1, ende) + "'";
      i = ende + 1;
    } else if (/[A-Za-zÄÖÜäöüß_]/.test(c)) {
      let j = i;
      while (j < s.length && /[A-Za-zÄÖÜäöüß_0-9]/.test(s[j])) {
        j++;
      }
      const wort = s.slice(i, j);
      if (wort === "true" || wort === "false") {
        out += wort.toUpperCase();
      } else if (s[j] === "(") {
        out += `"${wort}"`; // Funktionsaufruf (FC)
      } else {
        out += "#" + wort;
      }
      i = j;
    } else if (s.startsWith("==", i)) {
      out += "=";
      i += 2;
    } else if (s.startsWith("!=", i)) {
      out += "<>";
      i += 2;
    } else if (s.startsWith("&&", i)) {
      out += "AND";
      i += 2;
    } else if (s.startsWith("||", i)) {
      out += "OR";
      i += 2;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

// -----------------------------------------------------------------------------
// Variablen mit Geltungsbereich: global (Hauptprogramm) und lokal (Funktion)
// -----------------------------------------------------------------------------
// Datentyp einer Variablen (C++-Name) oder undefined
function leseTyp(z, name) {
  const rahmen = z.rahmen[z.rahmen.length - 1];
  if (rahmen && rahmen.refs && rahmen.refs[name]) {
    return z.typen && z.typen[rahmen.refs[name]];
  }
  const bereich = rahmen || z;
  return bereich.typen && Object.prototype.hasOwnProperty.call(bereich.vars, name) ? bereich.typen[name] : undefined;
}

function leseVariable(z, name) {
  const rahmen = z.rahmen[z.rahmen.length - 1];
  if (rahmen && rahmen.refs && rahmen.refs[name]) {
    // Referenzparameter: anderer Name für die Variable des Hauptprogramms
    return z.vars[rahmen.refs[name]];
  }
  if (rahmen && Object.prototype.hasOwnProperty.call(rahmen.vars, name)) {
    return rahmen.vars[name];
  }
  if (!rahmen && Object.prototype.hasOwnProperty.call(z.vars, name)) {
    return z.vars[name];
  }
  if (rahmen) {
    throw new KochFehler(`In der Funktion ${rahmen.name}() ist die Variable „${name}“ nicht bekannt – sie gehört zum Hauptprogramm.`, "geltung");
  }
  throw new KochFehler(`Die Variable „${name}“ ist hier nicht bekannt. Wurde sie vorher angelegt?`, "geltung");
}

// typ: Datentyp beim Anlegen (neu). Eine Ganzzahl-Variable schneidet Nachkommastellen ab wie in C++.
function schreibeVariable(z, name, wert, neu, typ) {
  const rahmen = z.rahmen[z.rahmen.length - 1];
  if (rahmen && rahmen.refs && rahmen.refs[name]) {
    const ziel = rahmen.refs[name];
    const t = z.typen && z.typen[ziel];
    z.vars[ziel] = istGanzzahl(t) && typeof wert === "number" && !Number.isInteger(wert) ? Math.trunc(wert) : wert;
    return;
  }
  const bereich = rahmen || z;
  if (!neu && !Object.prototype.hasOwnProperty.call(bereich.vars, name)) {
    if (rahmen) {
      throw new KochFehler(`In der Funktion ${rahmen.name}() gibt es keine Variable „${name}“.`, "geltung");
    }
    throw new KochFehler(`Die Variable „${name}“ ist hier nicht bekannt. Wurde sie vorher angelegt?`, "geltung");
  }
  if (!bereich.typen) {
    bereich.typen = {};
  }
  if (neu && typ) {
    bereich.typen[name] = typ;
  }
  const t = bereich.typen[name];
  bereich.vars[name] = istGanzzahl(t) && typeof wert === "number" && !Number.isInteger(wert) ? Math.trunc(wert) : wert;
}

// gedachte Speicheradresse einer Variablen des Hauptprogramms (für die Referenz-Darstellung)
function adresseVon(z, name) {
  const i = Object.keys(z.vars).indexOf(name);
  return i < 0 ? "?" : `0x${(0x100 + 4 * i).toString(16)}`;
}

function wertText(w) {
  if (w && typeof w === "object" && w.__ref) {
    return `→ ${w.__ref}`;
  }
  if (w === undefined || w === null) {
    return "–";
  }
  if (typeof w === "string") {
    return `"${w}"`;
  }
  if (typeof w === "boolean") {
    return w ? "true" : "false";
  }
  if (Array.isArray(w)) {
    return "[" + w.map(wertText).join(", ") + "]";
  }
  return String(w);
}

// Ausgabe mit cout: Zeichenketten ohne Anführungszeichen, true/false als 1/0
function coutText(w) {
  if (typeof w === "boolean") {
    return w ? "1" : "0";
  }
  if (typeof w === "string") {
    return w;
  }
  return wertText(w);
}

// -----------------------------------------------------------------------------
// Texte der Knoten (Struktogramm / PAP)
// -----------------------------------------------------------------------------
function knotenText(k) {
  switch (k.t) {
    case "aktion":
      return k.txt;
    case "zuw":
      return `${k.neu ? typName(k.typ) + " " : ""}${k.ziel} ${PFEIL} ${schoen(k.ausdruck)}`;
    case "ein":
      return `Eingabe: ${k.typ ? typName(k.typ) + " " : ""}${k.ziel} ← ${k.quelle}`;
    case "aus":
      return `Ausgabe: ${k.ausdruck}`;
    case "wenn":
      return k.bed ? schoen(k.bed) + " ?" : "??? ";
    case "solange":
      return k.bed ? `solange ${schoen(k.bed)}` : "solange ???";
    case "wiederhole":
      return k.bed ? `solange ${schoen(k.bed)}` : "solange ???";
    case "fuer":
      return `${fuerKopf(k)}${k.von === null || k.von === undefined ? "???" : schoen(k.von)} bis ${k.bis === null || k.bis === undefined ? "???" : schoen(k.bis)}${fuerSchritt(k)}`;
    case "jede":
      if (k.offen) {
        return "Schleife ???";
      } else {
        const tn = typName(k.typ || "string");
        return JEDE[tn] ? `für ${JEDE[tn]} ${tn} ${k.var} in ${k.liste}` : `für jedes Element ${k.var} in ${k.liste}`;
      }
    case "aufruf":
      return (k.neu && k.ziel ? typName(k.typ) + " " : "") + aufrufText(k, PFEIL);
    case "rueckgabe":
      return `Rückgabe ${k.ausdruck}`;
    case "leer":
      return "???";
    default:
      return "?";
  }
}

// Zählschleife im Struktogramm: „Von Ganzzahl i = 0 bis 10, SW = +1“
// Schrittweite (SW): ganze Zahl von -3 bis +3, aber nicht 0 (sonst Endlosschleife)
const SW_MIN = -3;
const SW_MAX = 3;
function pruefeSchrittweite(sw) {
  if (!Number.isInteger(sw) || sw === 0 || sw < SW_MIN || sw > SW_MAX) {
    throw new Error(`Schrittweite ${sw} ist nicht erlaubt: nur ganze Zahlen von ${SW_MIN} bis +${SW_MAX}, nicht 0.`);
  }
  return sw;
}
function schrittweite(k) {
  return k.sw === undefined || k.sw === null ? 1 : pruefeSchrittweite(k.sw);
}
function mitVorzeichen(n) {
  return n > 0 ? `+${n}` : String(n);
}
function fuerKopf(k) {
  return `Von Ganzzahl ${k.var} = `;
}
function fuerSchritt(k) {
  return `, SW = ${mitVorzeichen(schrittweite(k))}`;
}
// Bedingung und Weiterzählen: aufwärts mit ≤, abwärts mit ≥
function fuerVergleich(k) {
  return schrittweite(k) > 0 ? "<=" : ">=";
}
function fuerWeiter(k) {
  const sw = schrittweite(k);
  return `${k.var} ${sw > 0 ? "+" : "-"} ${Math.abs(sw)}`;
}

// zuweisung: "=" für C++, PFEIL für Struktogramm / PAP
function aufrufText(k, zuweisung) {
  const z = zuweisung || "=";
  const ruf = `${k.name}(${k.args.join(", ")})`;
  if (!k.ziel) {
    return ruf;
  }
  return k.plus ? `${k.ziel} ${z} ${k.ziel} + ${ruf}` : `${k.ziel} ${z} ${ruf}`;
}

// -----------------------------------------------------------------------------
// Variablen, die in einem Block (main oder Funktion) angelegt werden
// -----------------------------------------------------------------------------
// Richtlinie im Unterricht: In C++ werden alle Variablen direkt zu Beginn von
// main() bzw. der Funktion deklariert. Ausnahme: Schleifenvariablen
// (for (int i = …) und for (string b : liste)) stehen im Schleifenkopf.
function deklarationen(liste, aus) {
  const out = aus || [];
  const dazu = (name, typ) => {
    if (name && !out.some((d) => d.name === name)) {
      out.push({ name, typ: typ || "int" });
    }
  };
  for (const k of liste) {
    if (k.t === "zuw" && k.neu) {
      dazu(k.ziel, k.typ);
    } else if (k.t === "ein" && k.typ) {
      dazu(k.ziel, k.typ);
    } else if (k.t === "aufruf" && k.neu && k.ziel) {
      dazu(k.ziel, k.typ);
    }
    for (const feld of ["ja", "nein", "rumpf"]) {
      if (k[feld]) {
        deklarationen(k[feld], out);
      }
    }
  }
  return out;
}

// -----------------------------------------------------------------------------
// Code-Erzeugung: Liste von Zeilen {text, knoten, tiefe}
// -----------------------------------------------------------------------------
// teil: "ende" markiert die Zeile, in der eine fußgesteuerte Schleife prüft
// dekl: Name der Variablen, die in dieser Zeile deklariert wird
function cppZeilen(prog) {
  const z = [];
  const zeile = (text, knoten, tiefe, extra) => z.push(Object.assign({ text: "    ".repeat(tiefe) + text, knoten }, extra || {}));
  const kopfDeklarationen = (liste) => {
    const d = deklarationen(liste);
    for (const v of d) {
      const feld = arrayTyp(v.typ);
      zeile(feld ? `${feld.grund} ${v.name}[${feld.n}];` : `${v.typ} ${v.name};`, null, 1, { dekl: v.name });
    }
    if (d.length) {
      zeile("", null, 0);
    }
  };
  const block = (liste, t) => {
    for (const k of liste) {
      knotenCpp(k, t);
    }
  };
  function knotenCpp(k, t) {
    switch (k.t) {
      case "aktion":
        zeile(k.cpp, k, t);
        break;
      case "zuw":
        zeile(`${k.ziel} = ${k.ausdruck};`, k, t);
        break;
      case "ein":
        if (arrayTyp(k.typ)) {
          zeile(`einlesen(${k.ziel});   // ${k.quelle}`, k, t);
        } else if (k.typ && /^vector/.test(k.typ)) {
          zeile(`einlesen(${k.ziel});   // ${k.quelle} füllt die Liste`, k, t);
        } else {
          zeile(`cin >> ${k.ziel};   // ${k.quelle}`, k, t);
        }
        break;
      case "aus":
        zeile(`cout << ${k.ausdruck.split(",").map((s) => s.trim()).join(' << " " << ')} << "\\n";`, k, t);
        break;
      case "wenn":
        zeile(`if (${k.bed || "???"}) {`, k, t);
        block(k.ja, t + 1);
        if (k.nein && k.nein.length) {
          zeile("} else {", k, t);
          block(k.nein, t + 1);
        }
        zeile("}", k, t);
        break;
      case "solange":
        zeile(`while (${k.bed || "???"}) {`, k, t);
        block(k.rumpf, t + 1);
        zeile("}", k, t);
        break;
      case "wiederhole":
        zeile("do {", k, t);
        block(k.rumpf, t + 1);
        zeile(`} while (${k.bed || "???"});`, k, t, { teil: "ende" });
        break;
      case "fuer":
        {
          const sw = schrittweite(k);
          const weiter = sw === 1 ? `${k.var}++` : sw === -1 ? `${k.var}--` : `${k.var} ${sw > 0 ? "+=" : "-="} ${Math.abs(sw)}`;
          zeile(`for (int ${k.var} = ${k.von}; ${k.var} ${fuerVergleich(k)} ${k.bis}; ${weiter}) {`, k, t);
        }
        block(k.rumpf, t + 1);
        zeile("}", k, t);
        break;
      case "jede":
        zeile(`for (${k.typ || "string"} ${k.var} : ${k.liste}) {`, k, t);
        block(k.rumpf, t + 1);
        zeile("}", k, t);
        break;
      case "aufruf":
        zeile(aufrufText(k) + ";", k, t);
        break;
      case "rueckgabe":
        zeile(`return ${k.ausdruck};`, k, t);
        break;
      default:
        zeile("???   // Lücke füllen", k, t);
    }
  }
  // Richtlinie (Skript S. 42): Funktionen vor main() deklarieren (Prototyp)
  // und nach main() definieren.
  const kopf = (f) => `${f.typ || "int"} ${f.name}(${f.params.map((p) => `${p.typ} ${p.ref ? "&" : ""}${p.name}`).join(", ")})`;
  const funktionen = prog.funktionen || [];
  for (const f of funktionen) {
    zeile(`${kopf(f)};   // Deklaration (Prototyp)`, null, 0, { prototyp: f.name });
  }
  if (funktionen.length) {
    zeile("", null, 0);
  }
  zeile("int main() {", null, 0, { funktion: "main" });
  kopfDeklarationen(prog.haupt);
  block(prog.haupt, 1);
  zeile("    return 0;", null, 0);
  zeile("}", null, 0);
  for (const f of funktionen) {
    zeile("", null, 0);
    zeile(`${kopf(f)} {   // Definition`, null, 0, { funktion: f.name });
    kopfDeklarationen(f.rumpf);
    block(f.rumpf, 1);
    zeile("}", null, 0);
  }
  return z;
}

function sclZeilen(prog) {
  const z = [];
  const zeile = (text, knoten, tiefe) => z.push({ text: "    ".repeat(tiefe) + text, knoten });
  const block = (liste, t) => {
    for (const k of liste) {
      knotenScl(k, t);
    }
  };
  function knotenScl(k, t) {
    switch (k.t) {
      case "aktion":
        zeile(k.scl, k, t);
        break;
      case "zuw":
        zeile(`#${k.ziel} := ${sclAusdruck(k.ausdruck)};`, k, t);
        break;
      case "ein":
        if (arrayTyp(k.typ)) {
          zeile(`// #${k.ziel} : Array[0..${arrayTyp(k.typ).n - 1}] of Int – gefüllt von ${k.quelle}`, k, t);
        } else {
          zeile(`#${k.ziel} := "${k.quelle.replace(/\s/g, "_")}";`, k, t);
        }
        break;
      case "aus":
        zeile(`"HMI".Anzeige := ${sclAusdruck(k.ausdruck.split(",")[0].trim())};`, k, t);
        break;
      case "wenn":
        zeile(`IF ${k.bed ? sclAusdruck(k.bed) : "???"} THEN`, k, t);
        block(k.ja, t + 1);
        if (k.nein && k.nein.length) {
          zeile("ELSE", k, t);
          block(k.nein, t + 1);
        }
        zeile("END_IF;", k, t);
        break;
      case "solange":
        zeile(`WHILE ${k.bed ? sclAusdruck(k.bed) : "???"} DO`, k, t);
        block(k.rumpf, t + 1);
        zeile("END_WHILE;", k, t);
        break;
      case "wiederhole":
        zeile("REPEAT", k, t);
        block(k.rumpf, t + 1);
        zeile(`UNTIL NOT (${k.bed ? sclAusdruck(k.bed) : "???"})`, k, t);
        zeile("END_REPEAT;", k, t);
        break;
      case "fuer":
        zeile(`FOR #${k.var} := ${sclAusdruck(String(k.von))} TO ${sclAusdruck(String(k.bis))}${schrittweite(k) === 1 ? "" : ` BY ${schrittweite(k)}`} DO`, k, t);
        block(k.rumpf, t + 1);
        zeile("END_FOR;", k, t);
        break;
      case "jede":
        zeile(`FOR #k := 0 TO #anzahl - 1 DO`, k, t);
        zeile(`#${k.var} := #${k.liste}[#k];`, k, t + 1);
        block(k.rumpf, t + 1);
        zeile("END_FOR;", k, t);
        break;
      case "aufruf": {
        const ruf = `"${k.name}"(${k.args.map((a) => sclAusdruck(a)).join(", ")})`;
        zeile(k.ziel ? `#${k.ziel} := ${k.plus ? "#" + k.ziel + " + " : ""}${ruf};` : ruf + ";", k, t);
        break;
      }
      case "rueckgabe":
        zeile(`#${"RET_VAL"} := ${sclAusdruck(k.ausdruck)};`, k, t);
        zeile("RETURN;", k, t);
        break;
      default:
        zeile("???   // Lücke füllen", k, t);
    }
  }
  for (const f of prog.funktionen || []) {
    zeile(`FUNCTION "${f.name}" : ${f.typ === "void" ? "Void" : "Int"}`, null, 0);
    const ein = f.params.filter((p) => !p.ref).map((p) => p.name);
    const durch = f.params.filter((p) => p.ref).map((p) => p.name);
    if (ein.length) {
      zeile(`// Eingänge (VAR_INPUT): ${ein.join(", ")}`, null, 0);
    }
    if (durch.length) {
      zeile(`// Durchgänge (VAR_IN_OUT): ${durch.join(", ")}`, null, 0);
    }
    zeile("BEGIN", null, 0);
    block(f.rumpf, 1);
    zeile("END_FUNCTION", null, 0);
    zeile("", null, 0);
  }
  zeile(`ORGANIZATION_BLOCK "Main"`, null, 0);
  zeile("BEGIN", null, 0);
  block(prog.haupt, 1);
  zeile("END_ORGANIZATION_BLOCK", null, 0);
  return z;
}

// -----------------------------------------------------------------------------
// Ausführung als Generator: jeder yield ist ein Schritt
// -----------------------------------------------------------------------------
function neuerZustand(eingabe, kueche) {
  return { vars: {}, rahmen: [], eingabe: Object.assign({}, eingabe), k: kueche, ausgabe: [], schritte: 0 };
}

function* fuehreAus(prog, z) {
  yield* fuehreBlock(prog.haupt, z, prog);
}

function* fuehreBlock(liste, z, prog) {
  for (const k of liste) {
    yield* fuehreKnoten(k, z, prog);
  }
}

function* fuehreKnoten(k, z, prog) {
  switch (k.t) {
    case "leer":
      throw new KochFehler("Im Rezept ist noch eine Lücke leer (???). Erst alle Lücken füllen!", "luecke");
    case "aktion":
      if (k.f) {
        k.f(z);
      }
      yield { knoten: k, text: k.txt };
      return;
    case "zuw": {
      const w = werte(k.ausdruck, z);
      schreibeVariable(z, k.ziel, w, !!k.neu, k.typ || "int");
      const neuWert = leseVariable(z, k.ziel);
      const abgeschnitten = neuWert !== w ? ` (Ganzzahl: Nachkommastellen von ${wertText(w)} abgeschnitten)` : "";
      yield { knoten: k, text: `${k.ziel} ${PFEIL} ${schoen(k.ausdruck)} → ${k.ziel} ist jetzt ${wertText(neuWert)}${abgeschnitten}` };
      return;
    }
    case "ein": {
      const w = z.eingabe[k.ziel];
      schreibeVariable(z, k.ziel, w, true, k.typ);
      if (k.f) {
        k.f(z, w);
      }
      yield { knoten: k, text: `${k.quelle} liefert ${wertText(w)}` };
      return;
    }
    case "aus": {
      const teile = k.ausdruck.split(",").map((s) => s.trim());
      const werteListe = teile.map((t) => wertText(werte(t, z)));
      z.ausgabe.push(teile.map((t, i) => `${t} = ${werteListe[i]}`).join(", "));
      // So erscheint es auf dem Bildschirm (cout): Text ohne Anführungszeichen, bool als 1 / 0
      z.cout = z.cout || [];
      z.cout.push(teile.map((t) => coutText(werte(t, z))).join(" "));
      yield { knoten: k, text: `Ausgabe: ${teile.map((t, i) => `${t} = ${werteListe[i]}`).join(", ")}` };
      return;
    }
    case "wenn": {
      if (!k.bed) {
        throw new KochFehler("Die Bedingung der Verzweigung fehlt noch (???).", "luecke");
      }
      const b = !!werte(k.bed, z);
      yield { knoten: k, text: `Bedingung ${schoen(k.bed)} ist ${b ? "wahr → ja-Zweig" : "falsch → nein-Zweig"}`, zweig: b };
      yield* fuehreBlock(b ? k.ja : k.nein || [], z, prog);
      return;
    }
    case "solange": {
      if (!k.bed) {
        throw new KochFehler("Die Bedingung der Schleife fehlt noch (???).", "luecke");
      }
      let n = 0;
      for (;;) {
        const b = !!werte(k.bed, z);
        yield { knoten: k, text: `Prüfen: ${schoen(k.bed)} ist ${b ? "wahr → Schleife läuft" : "falsch → Schleife endet"}`, zweig: b };
        if (!b) {
          break;
        }
        n++;
        if (n > MAX_DURCHLAEUFE) {
          throw new KochFehler(`Endlosschleife! Nach ${MAX_DURCHLAEUFE} Durchläufen ist ${schoen(k.bed)} immer noch wahr. Der Koch zieht den Notaus.`, "endlos");
        }
        yield* fuehreBlock(k.rumpf, z, prog);
      }
      return;
    }
    case "wiederhole": {
      if (!k.bed) {
        throw new KochFehler("Die Bedingung der Schleife fehlt noch (???).", "luecke");
      }
      let n = 0;
      for (;;) {
        n++;
        if (n > MAX_DURCHLAEUFE) {
          throw new KochFehler(`Endlosschleife! Nach ${MAX_DURCHLAEUFE} Durchläufen ist ${schoen(k.bed)} immer noch wahr. Der Koch zieht den Notaus.`, "endlos");
        }
        yield* fuehreBlock(k.rumpf, z, prog);
        const b = !!werte(k.bed, z);
        yield { knoten: k, text: `Prüfen (am Ende): ${schoen(k.bed)} ist ${b ? "wahr → noch einmal" : "falsch → Schleife endet"}`, zweig: b, ende: true };
        if (!b) {
          break;
        }
      }
      return;
    }
    case "fuer": {
      if (k.von === null || k.von === undefined || k.bis === null || k.bis === undefined) {
        throw new KochFehler("Start- oder Endwert der Zählschleife fehlt noch (???).", "luecke");
      }
      const von = werte(String(k.von), z);
      const bis = werte(String(k.bis), z);
      const sw = schrittweite(k);
      schreibeVariable(z, k.var, von, true, "int");
      // eigener Schritt für den Startwert (im PAP: eigener Kasten vor der Raute)
      yield { knoten: k, text: `${k.var} ${PFEIL} ${von} → ${k.var} ist jetzt ${von}`, start: true };
      let n = 0;
      for (;;) {
        const i = leseVariable(z, k.var);
        const b = sw > 0 ? i <= bis : i >= bis;
        yield { knoten: k, text: `${k.var} = ${i}: ${k.var} ${sw > 0 ? "≤" : "≥"} ${bis} ist ${b ? "wahr → Durchlauf" : "falsch → Schleife endet"}`, zweig: b };
        if (!b) {
          break;
        }
        n++;
        if (n > MAX_DURCHLAEUFE) {
          throw new KochFehler("Endlosschleife!", "endlos");
        }
        yield* fuehreBlock(k.rumpf, z, prog);
        schreibeVariable(z, k.var, leseVariable(z, k.var) + sw);
        // eigener Schritt für das Weiterzählen (im PAP: Kasten unter dem Rumpf)
        yield { knoten: k, text: `${k.var} ${PFEIL} ${fuerWeiter(k)} → ${k.var} ist jetzt ${leseVariable(z, k.var)}`, weiter: true };
      }
      return;
    }
    case "jede": {
      if (k.offen) {
        throw new KochFehler("Die Schleife ist noch nicht festgelegt (???).", "luecke");
      }
      const liste = werte(k.liste, z);
      for (let i = 0; i < liste.length; i++) {
        schreibeVariable(z, k.var, liste[i], true, k.typ || "string");
        yield { knoten: k, text: `Element ${i + 1} von ${liste.length}: ${k.var} = ${wertText(liste[i])}`, zweig: true };
        yield* fuehreBlock(k.rumpf, z, prog);
      }
      yield { knoten: k, text: `Alle ${liste.length} Elemente bearbeitet → Schleife endet`, zweig: false };
      return;
    }
    case "aufruf": {
      const f = (prog.funktionen || []).find((x) => x.name === k.name);
      const args = k.args.map((a) => werte(a, z));
      const rahmen = { name: k.name, vars: {}, typen: {}, refs: {} };
      f.params.forEach((p, i) => {
        if (p.ref) {
          const ziel = k.args[i];
          if (!/^[A-Za-z_]\w*$/.test(ziel) || !Object.prototype.hasOwnProperty.call(z.vars, ziel)) {
            throw new KochFehler(`Für den Referenzparameter „${p.name}“ muss eine Variable des Hauptprogramms übergeben werden.`, "geltung");
          }
          rahmen.refs[p.name] = ziel;
          return;
        }
        rahmen.typen[p.name] = p.typ;
        rahmen.vars[p.name] = istGanzzahl(p.typ) && typeof args[i] === "number" ? Math.trunc(args[i]) : args[i];
      });
      z.rahmen.push(rahmen);
      const refText = Object.keys(rahmen.refs).map((n) => `${n} ist ein anderer Name für ${rahmen.refs[n]}`).join(", ");
      yield {
        knoten: k,
        text: refText
          ? `Aufruf ${k.name}(${k.args.join(", ")}): keine Kopie – ${refText}.`
          : `Aufruf ${k.name}(${args.map(wertText).join(", ")}): Die Parameter werden als lokale Variablen angelegt.`,
        aufruf: true,
      };
      let rueck;
      try {
        yield* fuehreBlock(f.rumpf, z, prog);
      } catch (e) {
        if (e && e.rueckgabe !== undefined) {
          rueck = e.rueckgabe;
        } else {
          throw e;
        }
      }
      z.rahmen.pop();
      if (z.k && z.k.helfer) {
        z.k.helfer.zettel = rueck === undefined ? null : rueck;
        z.k.helfer.gespeichert = !!k.ziel;
      }
      if (k.ziel) {
        const alt = k.plus ? leseVariable(z, k.ziel) : 0;
        schreibeVariable(z, k.ziel, (k.plus ? alt : 0) + (rueck === undefined ? 0 : rueck), !!k.neu, k.typ || f.typ || "int");
        yield { knoten: k, text: `${k.name}() liefert ${wertText(rueck)} zurück. Die lokalen Variablen verschwinden. ${k.ziel} ist jetzt ${wertText(leseVariable(z, k.ziel))}.` };
      } else {
        yield { knoten: k, text: `${k.name}() ist fertig. ${rueck !== undefined ? `Der Rückgabewert ${wertText(rueck)} wird nicht gespeichert und geht verloren!` : f.params.some((p) => p.ref) ? "Was sie über die Referenzen geschrieben hat, steht direkt in den Variablen des Hauptprogramms." : ""}` };
      }
      return;
    }
    case "rueckgabe": {
      const w = werte(k.ausdruck, z);
      yield { knoten: k, text: `Rückgabe ${wertText(w)}` };
      throw { rueckgabe: w };
    }
    default:
      throw new KochFehler("Unbekannter Baustein.");
  }
}

// Programm komplett ausführen (ohne Animation), z. B. für Testfälle
function fuehreKomplett(prog, z, maxSchritte) {
  const gen = fuehreAus(prog, z);
  let n = 0;
  for (;;) {
    const r = gen.next();
    if (r.done) {
      return { ok: true, schritte: n };
    }
    n++;
    if (n > (maxSchritte || 2000)) {
      throw new KochFehler("Zu viele Schritte.", "endlos");
    }
  }
}

// Alle Knoten eines Programms (für Lücken-Markierung)
function alleKnoten(liste, aus) {
  const out = aus || [];
  for (const k of liste) {
    out.push(k);
    for (const feld of ["ja", "nein", "rumpf"]) {
      if (k[feld]) {
        alleKnoten(k[feld], out);
      }
    }
  }
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { arrayTyp, deklarationen, coutText, KochFehler, werte, schoen, typName, funktionKopf, sclAusdruck, knotenText, cppZeilen, sclZeilen, neuerZustand, fuehreAus, fuehreKomplett, wertText, leseVariable, alleKnoten };
}
