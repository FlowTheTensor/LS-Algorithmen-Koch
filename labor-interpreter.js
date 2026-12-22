// =============================================================================
//  labor-interpreter.js – kleiner C++-Interpreter für das Code-Labor
// =============================================================================
//  Führt C++-Programme im Umfang des Unterrichts Schritt für Schritt aus und
//  merkt sich nach jedem Schritt den Speicher (Stack) und die Ausgabe – wie
//  Python Tutor, aber komplett im Browser (eigene Umsetzung, kein fremder Code).
//
//  Unterstützt:
//    Datentypen   int, short, long, long long, unsigned, char, bool, float,
//                 double, string, const; Arrays (1- und 2-dimensional)
//    Ein-/Ausgabe cin >> …, cout << … mit "\n" (endl geht auch, gibt aber
//                 einen Richtlinien-Hinweis), fixed, scientific,
//                 setprecision(n), setw(n), setfill(c), left, right
//    Kontrolle    if/else, switch/case, for, foreach über Arrays, while,
//                 do-while, break, continue, return
//    Funktionen   eigene Funktionen (call by value, Arrays als Referenz),
//                 Prototypen, Rekursion; sqrt, pow, abs, fabs, floor, ceil,
//                 round, min, max, rand, srand, time
//  Nicht unterstützt: Zeiger, struct, vector, Klassen, Dateien.
//
//  Reines JavaScript ohne p5 – läuft auch in Node (für Tests).
// =============================================================================

class CppFehler extends Error {
  // art: "syntax" (beim Übersetzen) oder "laufzeit"
  constructor(text, zeile, art) {
    super(text);
    this.zeile = zeile || 0;
    this.art = art || "laufzeit";
  }
}

// -----------------------------------------------------------------------------
// 1. Lexer: Quelltext → Tokens
// -----------------------------------------------------------------------------
const CPP_OPERATOREN = ["<<=", ">>=", "::", "->", "++", "--", "+=", "-=", "*=", "/=", "%=", "==", "!=", "<=", ">=", "&&", "||", "<<", ">>", "+", "-", "*", "/", "%", "=", "<", ">", "!", "&", "|", "^", "~", "?", ":", ";", ",", ".", "(", ")", "[", "]", "{", "}"];
const CPP_ESCAPES = { n: "\n", t: "\t", r: "\r", 0: "\0", "\\": "\\", "'": "'", '"': '"', a: "\x07", b: "\b", f: "\f", v: "\v" };

function cppLexer(quelltext) {
  const s = String(quelltext).replace(/\r\n?/g, "\n");
  const tokens = [];
  let i = 0;
  let zeile = 1;
  let zeilenAnfang = true;
  const tok = (t, v, extra) => tokens.push(Object.assign({ t, v, zeile }, extra || {}));
  while (i < s.length) {
    const c = s[i];
    if (c === "\n") {
      zeile++;
      i++;
      zeilenAnfang = true;
      continue;
    }
    if (c === " " || c === "\t" || c === "\v" || c === "\f" || c === " ") {
      i++;
      continue;
    }
    if (c === "/" && s[i + 1] === "/") {
      while (i < s.length && s[i] !== "\n") {
        i++;
      }
      continue;
    }
    if (c === "/" && s[i + 1] === "*") {
      const start = zeile;
      i += 2;
      while (i < s.length && !(s[i] === "*" && s[i + 1] === "/")) {
        if (s[i] === "\n") {
          zeile++;
        }
        i++;
      }
      if (i >= s.length) {
        throw new CppFehler("Der Kommentar /* … wird nie mit */ geschlossen.", start, "syntax");
      }
      i += 2;
      continue;
    }
    if (c === "#" && zeilenAnfang) {
      let j = i;
      while (j < s.length && s[j] !== "\n") {
        j++;
      }
      tok("pre", s.slice(i, j).trim());
      i = j;
      continue;
    }
    zeilenAnfang = false;
    if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(s[i + 1] || ""))) {
      let j = i;
      while (/[0-9]/.test(s[j] || "")) {
        j++;
      }
      let komma = false;
      if (s[j] === "." && /[0-9]/.test(s[j + 1] || "")) {
        komma = true;
        j++;
        while (/[0-9]/.test(s[j] || "")) {
          j++;
        }
      } else if (s[j] === "." && !/[A-Za-z_]/.test(s[j + 1] || "")) {
        komma = true; // "3." ist eine Gleitpunktzahl
        j++;
      }
      if (/[eE]/.test(s[j] || "") && /[-+0-9]/.test(s[j + 1] || "")) {
        komma = true;
        j++;
        if (/[-+]/.test(s[j])) {
          j++;
        }
        while (/[0-9]/.test(s[j] || "")) {
          j++;
        }
      }
      const text = s.slice(i, j);
      let suffix = "";
      while (/[fFlLuU]/.test(s[j] || "")) {
        suffix += s[j];
        j++;
      }
      if (/[A-Za-z_]/.test(s[j] || "")) {
        throw new CppFehler(`„${s.slice(i, j + 1)}…“ ist kein gültiger Name: Namen dürfen nicht mit einer Ziffer beginnen.`, zeile, "syntax");
      }
      tok("zahl", Number(text), { komma: komma || /f/i.test(suffix), text: text + suffix });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let j = i;
      while (/[A-Za-z_0-9]/.test(s[j] || "")) {
        j++;
      }
      if (/[äöüÄÖÜß]/.test(s[j] || "")) {
        throw new CppFehler(`Umlaute und ß sind in Namen nicht erlaubt („${s.slice(i, j + 1)}…“).`, zeile, "syntax");
      }
      tok("wort", s.slice(i, j));
      i = j;
      continue;
    }
    if (/[äöüÄÖÜß]/.test(c)) {
      throw new CppFehler("Umlaute und ß sind in Namen nicht erlaubt.", zeile, "syntax");
    }
    if (c === '"' || c === "'") {
      const ende = c;
      let j = i + 1;
      let text = "";
      while (j < s.length && s[j] !== ende) {
        if (s[j] === "\n") {
          throw new CppFehler(ende === '"' ? "Die Zeichenkette wird nicht mit \" geschlossen." : "Das Zeichen wird nicht mit ' geschlossen.", zeile, "syntax");
        }
        if (s[j] === "\\") {
          const e = s[j + 1];
          text += Object.prototype.hasOwnProperty.call(CPP_ESCAPES, e) ? CPP_ESCAPES[e] : e;
          j += 2;
        } else {
          text += s[j];
          j++;
        }
      }
      if (j >= s.length) {
        throw new CppFehler(ende === '"' ? "Die Zeichenkette wird nicht mit \" geschlossen." : "Das Zeichen wird nicht mit ' geschlossen.", zeile, "syntax");
      }
      if (ende === "'") {
        if (text.length !== 1) {
          throw new CppFehler(text.length === 0 ? "'' ist leer – zwischen die Hochkommas gehört genau ein Zeichen." : `'${text}' sind mehrere Zeichen. Für Text "doppelte Anführungszeichen" verwenden.`, zeile, "syntax");
        }
        tok("zeichen", text.charCodeAt(0));
      } else {
        tok("text", text);
      }
      i = j + 1;
      continue;
    }
    const op = CPP_OPERATOREN.find((o) => s.startsWith(o, i));
    if (op) {
      tok("op", op);
      i += op.length;
      continue;
    }
    if (c === "„" || c === "“" || c === "”") {
      throw new CppFehler("Typografische Anführungszeichen („…“) gehen in C++ nicht – nimm \"…\".", zeile, "syntax");
    }
    throw new CppFehler(`Unbekanntes Zeichen „${c}“.`, zeile, "syntax");
  }
  tok("ende", "");
  return tokens;
}

// -----------------------------------------------------------------------------
// 2. Datentypen
// -----------------------------------------------------------------------------
// Ein Typ: { basis: "int"|"char"|"double"|"bool"|"string"|"void", bits, unsigned,
//            konst, name (wie im Quelltext), dims: [n, m] bei Arrays }
const TYP_WOERTER = new Set(["int", "double", "float", "char", "bool", "void", "long", "short", "unsigned", "signed", "const", "string", "auto"]);
const NICHT_UNTERSTUETZT = {
  vector: "vector",
  struct: "struct",
  class: "Klassen",
  new: "new / delete",
  delete: "new / delete",
  FILE: "Dateien",
  fstream: "Dateien",
  ifstream: "Dateien",
  ofstream: "Dateien",
  goto: "goto",
};

function typText(typ) {
  let t = typ.name;
  if (typ.dims && typ.dims.length) {
    t += typ.dims.map((d) => `[${d}]`).join("");
  }
  return t;
}

function istGanzTyp(typ) {
  return typ.basis === "int" || typ.basis === "char" || typ.basis === "bool";
}

// -----------------------------------------------------------------------------
// 3. Parser: Tokens → Syntaxbaum (mit Zeilennummern)
// -----------------------------------------------------------------------------
const BUILTINS = {
  sqrt: 1,
  pow: 2,
  abs: 1,
  fabs: 1,
  floor: 1,
  ceil: 1,
  round: 1,
  trunc: 1,
  min: 2,
  max: 2,
  rand: 0,
  srand: 1,
  time: 1,
  system: 1,
  exit: 1,
  getchar: 0,
  _getch: 0,
  getch: 0,
  sin: 1,
  cos: 1,
  tan: 1,
  log: 1,
  log10: 1,
  exp: 1,
};
const MANIPULATOREN = new Set(["endl", "fixed", "scientific", "left", "right", "setprecision", "setw", "setfill", "boolalpha", "noboolalpha", "flush", "defaultfloat"]);

class CppParser {
  constructor(tokens) {
    this.t = tokens;
    this.p = 0;
    this.hinweise = []; // Richtlinien-Hinweise {zeile, text}
    this.bereiche = [new Map()]; // globaler Bereich ganz unten
    this.funktionen = new Map(); // name → {typ, params, rumpf, zeile, definiert}
    this.aktFunktion = null;
    this.schleifenTiefe = 0;
    this.switchTiefe = 0;
  }

  // --- Token-Hilfen --------------------------------------------------------------
  akt(o) {
    return this.t[Math.min(this.p + (o || 0), this.t.length - 1)];
  }
  ist(v, o) {
    const k = this.akt(o);
    return (k.t === "op" || k.t === "wort") && k.v === v;
  }
  nimm() {
    return this.t[this.p++];
  }
  vorige() {
    return this.t[Math.max(0, this.p - 1)];
  }
  fehler(text, zeile) {
    throw new CppFehler(text, zeile || this.akt().zeile, "syntax");
  }
  zeigen(k) {
    if (k.t === "ende") {
      return "das Ende des Programms";
    }
    if (k.t === "text") {
      return `"${k.v}"`;
    }
    if (k.t === "zeichen") {
      return `'${String.fromCharCode(k.v)}'`;
    }
    if (k.t === "zahl") {
      return k.text;
    }
    return `„${k.v}“`;
  }
  erwarte(v, wozu) {
    if (this.ist(v)) {
      return this.nimm();
    }
    if (v === ";") {
      // Das fehlende Semikolon gehört ans Ende der vorigen Zeile
      this.fehler(`Hier fehlt ein Semikolon ; ${wozu || "am Ende der Anweisung"}.`, this.vorige().zeile);
    }
    if (v === ")" || v === "]" || v === "}") {
      this.fehler(`Erwartet wird „${v}“${wozu ? " " + wozu : ""}, gefunden ${this.zeigen(this.akt())}. Klammern zählen!`);
    }
    this.fehler(`Erwartet wird „${v}“${wozu ? " " + wozu : ""}, gefunden ${this.zeigen(this.akt())}.`);
  }
  name(wozu) {
    const k = this.akt();
    if (k.t !== "wort") {
      this.fehler(`Erwartet wird ein Name${wozu ? " " + wozu : ""}, gefunden ${this.zeigen(k)}.`);
    }
    if (TYP_WOERTER.has(k.v) || ["if", "else", "for", "while", "do", "return", "switch", "case", "default", "break", "continue", "true", "false"].includes(k.v)) {
      this.fehler(`„${k.v}“ ist ein reserviertes Wort und kann nicht als Name verwendet werden.`);
    }
    this.p++;
    return k.v;
  }

  // --- Geltungsbereiche (für Fehlermeldungen beim „Übersetzen“) ----------------
  neuerBereich() {
    this.bereiche.push(new Map());
  }
  bereichEnde() {
    this.bereiche.pop();
  }
  deklariere(name, typ, zeile) {
    const b = this.bereiche[this.bereiche.length - 1];
    if (b.has(name)) {
      this.fehler(`Die Variable „${name}“ ist in diesem Block schon deklariert (Zeile ${b.get(name).zeile}).`, zeile);
    }
    if (this.bereiche.length === 1 && this.funktionen.has(name)) {
      this.fehler(`„${name}“ ist schon der Name einer Funktion.`, zeile);
    }
    b.set(name, { typ, zeile });
  }
  suche(name) {
    for (let i = this.bereiche.length - 1; i >= 0; i--) {
      if (this.bereiche[i].has(name)) {
        return this.bereiche[i].get(name);
      }
    }
    return null;
  }

  // --- Typen -----------------------------------------------------------------------
  istTypStart(o) {
    const k = this.akt(o || 0);
    if (k.t !== "wort") {
      return false;
    }
    if (k.v === "std" && this.ist("::", (o || 0) + 1)) {
      return this.akt((o || 0) + 2).v === "string";
    }
    return TYP_WOERTER.has(k.v);
  }
  typ() {
    const zeile = this.akt().zeile;
    let konst = false;
    let unsigned = false;
    let lang = 0;
    let kurz = false;
    let basis = null;
    const woerter = [];
    for (;;) {
      const k = this.akt();
      if (k.t !== "wort") {
        break;
      }
      if (k.v === "std" && this.ist("::", 1) && this.akt(2).v === "string") {
        this.p += 3;
        basis = "string";
        woerter.push("string");
        continue;
      }
      if (!TYP_WOERTER.has(k.v)) {
        break;
      }
      this.p++;
      woerter.push(k.v);
      if (k.v === "const") {
        konst = true;
      } else if (k.v === "unsigned") {
        unsigned = true;
      } else if (k.v === "signed") {
        unsigned = false;
      } else if (k.v === "long") {
        lang++;
      } else if (k.v === "short") {
        kurz = true;
      } else if (k.v === "auto") {
        this.fehler("auto wird im Code-Labor nicht unterstützt – gib den Datentyp an (z. B. int).", zeile);
      } else {
        if (basis) {
          this.fehler(`Zwei Datentypen hintereinander (${woerter.join(" ")}).`, zeile);
        }
        basis = k.v;
      }
    }
    if (!basis) {
      if (unsigned || lang || kurz) {
        basis = "int";
      } else {
        this.fehler("Hier fehlt der Datentyp.", zeile);
      }
    }
    if (this.ist("*") || this.ist("&")) {
      if (this.ist("&") && this.aktFunktion === "__params__") {
        // Referenzparameter (call by reference) werden unten behandelt
      } else {
        this.fehler("Zeiger (*) und Referenzen (&) unterstützt das Code-Labor nicht.");
      }
    }
    const name = woerter.filter((w) => w !== "const" || true).join(" ");
    if (basis === "float") {
      return { basis: "double", float: true, bits: 32, unsigned: false, konst, name };
    }
    if (basis === "double") {
      return { basis: "double", bits: 64, unsigned: false, konst, name, lang: lang > 0 };
    }
    if (basis === "int") {
      return { basis: "int", bits: kurz ? 16 : lang >= 2 ? 64 : 32, unsigned, konst, name };
    }
    if (basis === "char") {
      return { basis: "char", bits: 8, unsigned, konst, name };
    }
    return { basis, bits: 0, unsigned: false, konst, name };
  }

  // --- Programm --------------------------------------------------------------------
  programm() {
    const globale = [];
    const includes = [];
    while (this.akt().t !== "ende") {
      const k = this.akt();
      if (k.t === "pre") {
        includes.push(k.v);
        this.p++;
        continue;
      }
      if (this.ist("using")) {
        this.nimm();
        if (this.ist("namespace")) {
          this.nimm();
          this.name("des Namensraums");
        } else {
          while (!this.ist(";") && this.akt().t !== "ende") {
            this.nimm();
          }
        }
        this.erwarte(";", "nach using namespace std");
        continue;
      }
      if (k.t === "wort" && NICHT_UNTERSTUETZT[k.v]) {
        this.fehler(`${NICHT_UNTERSTUETZT[k.v]} unterstützt das Code-Labor (noch) nicht.`);
      }
      if (!this.istTypStart()) {
        if (k.t === "wort" && this.ist("(", 1) && !this.funktionen.has(k.v)) {
          this.fehler(`Vor der Funktion ${k.v}() fehlt der Rückgabetyp (z. B. int ${k.v}() oder void ${k.v}()).`);
        }
        this.fehler(`Außerhalb von Funktionen sind nur Deklarationen erlaubt – gefunden ${this.zeigen(k)}. Gehört das in main()?`);
      }
      const zeile = this.akt().zeile;
      const typ = this.typ();
      const name = this.name("nach dem Datentyp");
      if (this.ist("(")) {
        this.funktion(typ, name, zeile);
      } else {
        this.p -= 1;
        globale.push(this.deklarationRest(typ, zeile, true));
      }
    }
    const main = this.funktionen.get("main");
    if (!main || !main.rumpf) {
      this.fehler("Das Programm braucht eine Funktion int main() { … }.", this.vorige().zeile);
    }
    for (const [n, f] of this.funktionen) {
      if (!f.rumpf && f.benutzt) {
        this.fehler(`Die Funktion ${n}() ist deklariert, aber nirgends definiert (es fehlt der Funktionsrumpf).`, f.zeile);
      }
    }
    return { globale, funktionen: this.funktionen, includes, hinweise: this.hinweise };
  }

  funktion(typ, name, zeile) {
    this.erwarte("(");
    const params = [];
    if (this.ist("void") && this.ist(")", 1)) {
      this.nimm();
    }
    while (!this.ist(")")) {
      if (params.length) {
        this.erwarte(",", "zwischen den Parametern");
      }
      const pz = this.akt().zeile;
      const alt = this.aktFunktion;
      this.aktFunktion = "__params__";
      const ptyp = this.typ();
      this.aktFunktion = alt;
      let ref = false;
      if (this.ist("&")) {
        this.nimm();
        ref = true;
      }
      let pname = null;
      if (this.akt().t === "wort") {
        pname = this.name("des Parameters");
      }
      if (this.ist("[")) {
        // Array-Parameter: int feld[] oder int feld[10]
        this.nimm();
        if (!this.ist("]")) {
          this.ausdruck();
        }
        this.erwarte("]");
        ptyp.dims = [null];
        ptyp.name += "[]";
        ref = true;
      }
      if (this.ist("=")) {
        this.nimm();
        const def = this.bedingung();
        params.push({ typ: ptyp, name: pname, ref, zeile: pz, standard: def });
      } else {
        params.push({ typ: ptyp, name: pname, ref, zeile: pz });
      }
    }
    this.erwarte(")", "am Ende der Parameterliste");
    const vorhanden = this.funktionen.get(name);
    if (vorhanden && vorhanden.params.length !== params.length) {
      this.fehler(`Die Funktion ${name}() wird mit einer anderen Anzahl Parameter noch einmal deklariert (Überladen unterstützt das Code-Labor nicht).`, zeile);
    }
    if (this.ist(";")) {
      this.nimm();
      if (!vorhanden) {
        this.funktionen.set(name, { name, typ, params, rumpf: null, zeile });
      }
      return;
    }
    if (!this.ist("{")) {
      this.fehler(`Nach dem Funktionskopf ${name}(…) kommt entweder ; (Deklaration) oder { (Definition).`);
    }
    if (vorhanden && vorhanden.rumpf) {
      this.fehler(`Die Funktion ${name}() ist schon definiert (Zeile ${vorhanden.zeile}).`, zeile);
    }
    // Richtlinie (Skript S. 42): vor main() nur deklarieren, nach main() definieren
    const mainFertig = this.funktionen.get("main") && this.funktionen.get("main").rumpf;
    if (name !== "main" && !mainFertig) {
      this.hinweise.push({
        zeile,
        text: `Richtlinie: ${name}() vor main() nur deklarieren (Prototyp: ${typText(typ)} ${name}(…);) und erst nach main() definieren (Skript S. 42).`,
      });
    }
    const f = vorhanden || { name, typ, params, rumpf: null, zeile };
    f.typ = typ;
    f.zeile = zeile;
    f.params = params.map((p, i) => Object.assign({}, p, { name: p.name || (vorhanden && vorhanden.params[i].name), standard: p.standard || (vorhanden && vorhanden.params[i].standard) }));
    this.funktionen.set(name, f);
    this.aktFunktion = name;
    this.neuerBereich();
    for (const p of f.params) {
      if (!p.name) {
        this.fehler(`In der Definition von ${name}() braucht jeder Parameter einen Namen.`, zeile);
      }
      this.deklariere(p.name, p.typ, p.zeile);
    }
    f.rumpf = this.block(true);
    f.zeileEnde = this.vorige().zeile;
    this.bereichEnde();
    this.aktFunktion = null;
  }

  // --- Anweisungen -------------------------------------------------------------------
  // funktionsRumpf: Bereich wurde schon von der Funktion angelegt (Parameter)
  block(funktionsRumpf) {
    const zeile = this.erwarte("{").zeile;
    if (!funktionsRumpf) {
      this.neuerBereich();
    }
    const anweisungen = [];
    let schonAnweisung = false;
    while (!this.ist("}")) {
      if (this.akt().t === "ende") {
        this.fehler(`Die geschweifte Klammer { aus Zeile ${zeile} wird nie geschlossen. Es fehlt eine }.`, zeile);
      }
      const a = this.anweisung();
      if (a.art === "dekl") {
        if (schonAnweisung) {
          this.hinweise.push({
            zeile: a.zeile,
            text: `${a.vars.map((v) => v.name).join(", ")} wird erst hier deklariert. Richtlinie: Alle Variablen zu Beginn des Blocks deklarieren (Skript S. 10).`,
          });
        }
      } else if (a.art !== "leer") {
        schonAnweisung = true;
      }
      anweisungen.push(a);
    }
    const ende = this.nimm().zeile;
    if (!funktionsRumpf) {
      this.bereichEnde();
    }
    return { art: "block", anweisungen, zeile, zeileEnde: ende };
  }

  // Rumpf von if/for/while: Block oder einzelne Anweisung (eigener Bereich)
  rumpf() {
    if (this.ist("{")) {
      return this.block();
    }
    this.neuerBereich();
    const a = this.anweisung();
    this.bereichEnde();
    if (a.art === "dekl") {
      this.fehler("Eine Deklaration als einzige Anweisung ohne { } ergibt keinen Sinn.", a.zeile);
    }
    return a;
  }

  anweisung() {
    const k = this.akt();
    const zeile = k.zeile;
    if (k.t === "pre") {
      this.fehler("#include gehört ganz an den Anfang des Programms, nicht in eine Funktion.");
    }
    if (this.ist("{")) {
      return this.block();
    }
    if (this.ist(";")) {
      this.nimm();
      return { art: "leer", zeile };
    }
    if (k.t === "wort" && NICHT_UNTERSTUETZT[k.v]) {
      this.fehler(`${NICHT_UNTERSTUETZT[k.v]} unterstützt das Code-Labor (noch) nicht.`);
    }
    if (this.istTypStart()) {
      const typ = this.typ();
      const d = this.deklarationRest(typ, zeile, false);
      return d;
    }
    switch (k.t === "wort" ? k.v : "") {
      case "if": {
        this.nimm();
        this.erwarte("(", "nach if");
        const bed = this.bedAusdruck(zeile);
        this.erwarte(")", "am Ende der Bedingung");
        if (this.ist(";")) {
          this.hinweise.push({ zeile, text: "Achtung: Direkt nach if (…) steht ein Semikolon – dann gehört nichts mehr zur Verzweigung." });
        }
        const dann = this.rumpf();
        let sonst = null;
        let zeileElse = 0;
        if (this.ist("else")) {
          zeileElse = this.nimm().zeile;
          sonst = this.rumpf();
        }
        return { art: "if", bed, dann, sonst, zeile, zeileElse };
      }
      case "else":
        this.fehler("else ohne passendes if. Steht vielleicht ein ; nach if (…) oder fehlt eine }?");
        break;
      case "while": {
        this.nimm();
        this.erwarte("(", "nach while");
        const bed = this.bedAusdruck(zeile);
        this.erwarte(")", "am Ende der Bedingung");
        if (this.ist(";")) {
          this.hinweise.push({ zeile, text: "Achtung: Direkt nach while (…) steht ein Semikolon – das ist eine leere Schleife (oft eine Endlosschleife)." });
        }
        this.schleifenTiefe++;
        const r = this.rumpf();
        this.schleifenTiefe--;
        return { art: "while", bed, rumpf: r, zeile };
      }
      case "do": {
        this.nimm();
        this.schleifenTiefe++;
        const r = this.rumpf();
        this.schleifenTiefe--;
        const zeileEnde = this.akt().zeile;
        if (!this.ist("while")) {
          this.fehler("Nach dem Rumpf einer do-Schleife kommt while (Bedingung);");
        }
        this.nimm();
        this.erwarte("(", "nach while");
        const bed = this.ausdruck();
        this.erwarte(")", "am Ende der Bedingung");
        this.erwarte(";", "nach do { … } while (…)");
        return { art: "dowhile", bed, rumpf: r, zeile, zeileEnde };
      }
      case "for":
        return this.forSchleife();
      case "switch":
        return this.switchAnweisung();
      case "case":
      case "default":
        this.fehler(`${k.v} steht nur innerhalb von switch { … }.`);
        break;
      case "break":
        this.nimm();
        if (!this.schleifenTiefe && !this.switchTiefe) {
          this.fehler("break steht nur in einer Schleife oder in switch.", zeile);
        }
        this.erwarte(";", "nach break");
        return { art: "break", zeile };
      case "continue":
        this.nimm();
        if (!this.schleifenTiefe) {
          this.fehler("continue steht nur in einer Schleife.", zeile);
        }
        this.erwarte(";", "nach continue");
        return { art: "continue", zeile };
      case "return": {
        this.nimm();
        let e = null;
        if (!this.ist(";")) {
          e = this.ausdruck();
        }
        this.erwarte(";", "nach return");
        const f = this.funktionen.get(this.aktFunktion);
        if (f && f.typ.basis === "void" && e) {
          this.fehler(`${f.name}() ist void und kann keinen Wert zurückgeben.`, zeile);
        }
        if (f && f.typ.basis !== "void" && !e) {
          this.fehler(`${f.name}() muss einen Wert vom Typ ${f.typ.name} zurückgeben (return …;).`, zeile);
        }
        return { art: "return", e, zeile };
      }
      case "cout":
      case "cin":
      case "cerr":
        return this.ioAnweisung(zeile);
      case "std":
        if (this.ist("::", 1) && ["cout", "cin", "cerr"].includes(this.akt(2).v)) {
          this.p += 2;
          return this.ioAnweisung(zeile);
        }
        break;
      default:
    }
    const e = this.ausdruck();
    this.erwarte(";");
    if (e.k !== "zuw" && e.k !== "ruf" && e.k !== "pre" && e.k !== "post" && e.k !== "komma") {
      this.hinweise.push({ zeile, text: "Diese Anweisung berechnet etwas, speichert das Ergebnis aber nirgends (z. B. == statt =?)." });
    }
    return { art: "ausdruck", e, zeile };
  }

  deklarationRest(typ, zeile, global) {
    const vars = [];
    do {
      if (vars.length) {
        this.nimm(); // Komma
      }
      const vz = this.akt().zeile;
      const name = this.name("der Variablen");
      const vtyp = Object.assign({}, typ);
      const dims = [];
      while (this.ist("[")) {
        this.nimm();
        if (this.ist("]")) {
          dims.push(null);
        } else {
          const g = this.ausdruck();
          const n = konstWert(g, this);
          if (n === null) {
            this.fehler(`Die Größe des Arrays ${name} muss eine feste Zahl sein (oder eine const-Konstante).`, vz);
          }
          if (!Number.isInteger(n) || n <= 0) {
            this.fehler(`Die Größe des Arrays ${name} muss eine positive ganze Zahl sein.`, vz);
          }
          dims.push(n);
        }
        this.erwarte("]");
      }
      if (dims.length > 2) {
        this.fehler("Arrays mit mehr als zwei Dimensionen unterstützt das Code-Labor nicht.", vz);
      }
      if (dims.length) {
        vtyp.dims = dims;
      }
      if (typ.basis === "void") {
        this.fehler("Eine Variable kann nicht vom Typ void sein.", vz);
      }
      let init = null;
      if (this.ist("=") || this.ist("{")) {
        if (this.ist("=")) {
          this.nimm();
        }
        if (this.ist("{")) {
          init = { liste: this.initListe(dims.length || 1) };
          if (!dims.length) {
            init = init.liste.length ? init.liste[0] : { k: "zahl", v: 0, komma: false };
          }
        } else if (dims.length) {
          if (typ.basis === "char" && this.akt().t === "text") {
            const s = this.nimm().v;
            init = { liste: [...s].map((ch) => ({ k: "zeichen", v: ch.charCodeAt(0) })).concat([{ k: "zeichen", v: 0 }]) };
          } else {
            this.fehler(`Ein Array wird mit { … } initialisiert, z. B. int ${name}[3] = {1, 2, 3};`);
          }
        } else {
          init = this.zuweisung();
        }
      } else if (typ.konst) {
        this.fehler(`Die Konstante ${name} braucht sofort einen Wert (const … ${name} = …).`, vz);
      }
      if (dims[0] === null) {
        if (!init || !init.liste) {
          this.fehler(`Bei ${name}[] ohne Größe muss eine Initialisierungsliste folgen.`, vz);
        }
        dims[0] = init.liste.length;
      }
      if (init && init.liste && dims.length && init.liste.length > dims[0]) {
        this.fehler(`Zu viele Werte für ${name}[${dims[0]}].`, vz);
      }
      this.deklariere(name, vtyp, vz);
      vars.push({ name, typ: vtyp, init, zeile: vz });
    } while (this.ist(","));
    this.erwarte(";", "nach der Deklaration");
    return { art: "dekl", vars, zeile, global };
  }

  initListe(tiefe) {
    this.erwarte("{");
    const liste = [];
    while (!this.ist("}")) {
      if (liste.length) {
        this.erwarte(",", "zwischen den Werten");
        if (this.ist("}")) {
          break;
        }
      }
      if (this.ist("{")) {
        if (tiefe < 2) {
          this.fehler("Zu viele geschweifte Klammern in der Initialisierung.");
        }
        liste.push({ liste: this.initListe(1) });
      } else {
        liste.push(this.zuweisung());
      }
    }
    this.erwarte("}");
    return liste;
  }

  forSchleife() {
    const zeile = this.nimm().zeile;
    this.erwarte("(", "nach for");
    this.neuerBereich();
    // foreach: for (int x : feld)
    if (this.istTypStart()) {
      const start = this.p;
      const typ = this.typ();
      if (this.akt().t === "wort" && this.ist(":", 1)) {
        const name = this.name();
        this.nimm();
        const quelle = this.ausdruck();
        this.erwarte(")");
        this.deklariere(name, typ, zeile);
        this.hinweise.push({ zeile, text: `Die Laufvariable ${name} der foreach-Schleife muss im Schleifenkopf stehen – das ist die erlaubte Ausnahme der Richtlinie.`, info: true });
        this.schleifenTiefe++;
        const r = this.rumpf();
        this.schleifenTiefe--;
        this.bereichEnde();
        return { art: "foreach", name, typ, quelle, rumpf: r, zeile };
      }
      this.p = start;
    }
    let init = null;
    if (this.istTypStart()) {
      const typ = this.typ();
      init = this.deklarationRest(typ, zeile, false);
      this.hinweise.push({
        zeile,
        text: `Die Laufvariable ${init.vars.map((v) => v.name).join(", ")} der for-Schleife steht im Schleifenkopf – das ist die erlaubte Ausnahme der Richtlinie.`,
        info: true,
      });
    } else {
      if (!this.ist(";")) {
        init = { art: "ausdruck", e: this.ausdruck(), zeile };
      }
      this.erwarte(";", "nach dem Startwert im for-Kopf");
    }
    let bed = null;
    if (!this.ist(";")) {
      bed = this.bedAusdruck(zeile);
    }
    this.erwarte(";", "nach der Bedingung im for-Kopf");
    let weiter = null;
    if (!this.ist(")")) {
      weiter = this.ausdruck();
    }
    this.erwarte(")", "am Ende des for-Kopfs");
    if (this.ist(";")) {
      this.hinweise.push({ zeile, text: "Achtung: Direkt nach for (…) steht ein Semikolon – dann ist der Schleifenrumpf leer." });
    }
    this.schleifenTiefe++;
    const r = this.rumpf();
    this.schleifenTiefe--;
    this.bereichEnde();
    return { art: "for", init, bed, weiter, rumpf: r, zeile };
  }

  switchAnweisung() {
    const zeile = this.nimm().zeile;
    this.erwarte("(", "nach switch");
    const e = this.ausdruck();
    this.erwarte(")");
    this.erwarte("{", "nach switch (…)");
    this.neuerBereich();
    this.switchTiefe++;
    const faelle = [];
    let akt = null;
    while (!this.ist("}")) {
      if (this.akt().t === "ende") {
        this.fehler("Die geschweifte Klammer von switch wird nie geschlossen.", zeile);
      }
      if (this.ist("case")) {
        const cz = this.nimm().zeile;
        const w = this.bedingung();
        const n = konstWert(w, this);
        if (n === null) {
          this.fehler("Nach case muss ein fester Wert stehen (Zahl oder Zeichen).", cz);
        }
        this.erwarte(":", "nach case …");
        akt = { wert: n, anweisungen: [], zeile: cz };
        faelle.push(akt);
        continue;
      }
      if (this.ist("default")) {
        const cz = this.nimm().zeile;
        this.erwarte(":", "nach default");
        akt = { standard: true, anweisungen: [], zeile: cz };
        faelle.push(akt);
        continue;
      }
      if (!akt) {
        this.fehler("In switch muss zuerst case … : oder default: stehen.");
      }
      akt.anweisungen.push(this.anweisung());
    }
    this.nimm();
    this.switchTiefe--;
    this.bereichEnde();
    return { art: "switch", e, faelle, zeile };
  }

  ioAnweisung(zeile) {
    const wer = this.nimm().v;
    if (wer === "cin" && this.ist(".")) {
      this.nimm();
      const m = this.name();
      this.erwarte("(");
      while (!this.ist(")")) {
        this.nimm();
      }
      this.erwarte(")");
      this.erwarte(";");
      return { art: "leer", zeile, cinMethode: m };
    }
    if (wer === "cin") {
      if (!this.ist(">>")) {
        this.fehler(this.ist("<<") ? "Bei cin zeigen die Pfeile >> zur Variablen: cin >> zahl;" : "Nach cin kommt >> und eine Variable.");
      }
      const ziele = [];
      while (this.ist(">>")) {
        this.nimm();
        const z = this.postfix();
        if (z.k !== "var" && z.k !== "index") {
          this.fehler("Mit cin >> kann nur in eine Variable eingelesen werden.");
        }
        pruefeZiel(z, this);
        ziele.push(z);
      }
      if (this.ist("<<")) {
        this.fehler("Bei cin zeigen alle Pfeile nach rechts: cin >> a >> b;");
      }
      this.erwarte(";", "nach cin");
      return { art: "cin", ziele, zeile };
    }
    if (!this.ist("<<")) {
      this.fehler(this.ist(">>") ? "Bei cout zeigen die Pfeile << zum Bildschirm: cout << \"Text\";" : "Nach cout kommt << und das, was ausgegeben werden soll.");
    }
    const teile = [];
    while (this.ist("<<")) {
      this.nimm();
      const k = this.akt();
      if (k.t === "wort" && k.v === "std" && this.ist("::", 1)) {
        this.p += 2;
      }
      const m = this.akt();
      if (m.t === "wort" && MANIPULATOREN.has(m.v) && !this.suche(m.v)) {
        this.nimm();
        if (m.v === "endl" && !this.endlHinweis) {
          this.endlHinweis = true;
          this.hinweise.push({ zeile: m.zeile, text: 'Richtlinie: Für den Zeilenumbruch "\\n" verwenden statt endl, z. B. cout << summe << "\\n";' });
        }
        if (["setprecision", "setw", "setfill"].includes(m.v)) {
          if (!this.t.some((x) => x.t === "pre" && /iomanip/.test(x.v)) && !this.iomanipHinweis) {
            this.iomanipHinweis = true;
            this.hinweise.push({ zeile: m.zeile, text: `Für ${m.v}() muss #include <iomanip> eingebunden werden (Skript S. 13).` });
          }
          this.erwarte("(", `nach ${m.v}`);
          const a = this.ausdruck();
          this.erwarte(")");
          teile.push({ manip: m.v, arg: a });
        } else {
          teile.push({ manip: m.v });
        }
        continue;
      }
      teile.push({ e: this.additiv() });
    }
    if (this.ist(">>")) {
      this.fehler("Bei cout zeigen alle Pfeile nach links: cout << a << b;");
    }
    this.erwarte(";", "nach cout");
    return { art: "cout", teile, zeile };
  }

  // --- Ausdrücke (nach Rangfolge, Skript S. 19) -----------------------------------
  // Bedingung in if/while/for: Hinweis bei = statt ==
  bedAusdruck(zeile) {
    const e = this.ausdruck();
    if (e.k === "zuw" && e.op === "=") {
      this.hinweise.push({ zeile, text: "In der Bedingung steht = (Zuweisung). Für einen Vergleich braucht man == (Skript S. 18)." });
    }
    return e;
  }

  ausdruck() {
    const e = this.zuweisung();
    if (this.ist(",")) {
      const liste = [e];
      while (this.ist(",")) {
        this.nimm();
        liste.push(this.zuweisung());
      }
      return { k: "komma", liste, zeile: e.zeile };
    }
    return e;
  }
  zuweisung() {
    const l = this.bedingung();
    const k = this.akt();
    if (k.t === "op" && ["=", "+=", "-=", "*=", "/=", "%="].includes(k.v)) {
      this.nimm();
      pruefeZiel(l, this);
      const r = this.zuweisung();
      return { k: "zuw", op: k.v, ziel: l, wert: r, zeile: k.zeile, ruf: l.ruf || r.ruf };
    }
    return l;
  }
  bedingung() {
    const b = this.oder();
    if (this.ist("?")) {
      this.nimm();
      const j = this.ausdruck();
      this.erwarte(":", "im Bedingungsoperator ? :");
      const n = this.zuweisung();
      return { k: "cond", b, j, n, zeile: b.zeile, ruf: b.ruf || j.ruf || n.ruf };
    }
    return b;
  }
  binaer(naechste, ops) {
    let l = naechste();
    for (;;) {
      const k = this.akt();
      if (k.t === "op" && ops.includes(k.v)) {
        this.nimm();
        const r = naechste();
        l = { k: "bin", op: k.v, l, r, zeile: k.zeile, ruf: l.ruf || r.ruf };
      } else {
        return l;
      }
    }
  }
  oder() {
    return this.binaer(() => this.und(), ["||"]);
  }
  und() {
    return this.binaer(() => this.gleich(), ["&&"]);
  }
  gleich() {
    const e = this.binaer(() => this.vergleich(), ["==", "!="]);
    if (e.k === "bin" && (e.op === "==" || e.op === "!=") && (istGleitpunkt(e.l) || istGleitpunkt(e.r)) && !this.gleitHinweis) {
      this.gleitHinweis = true;
      this.hinweise.push({
        zeile: e.zeile,
        text: `${e.op} mit einer Gleitpunktzahl ist kritisch: Sie wird nur ungefähr gespeichert (0.1 + 0.2 ist nicht genau 0.3). Als Schleifenabbruch droht eine Endlosschleife. Besser < bzw. > oder fabs(a - b) < 0.0001.`,
      });
    }
    return e;
  }
  vergleich() {
    const e = this.binaer(() => this.additiv(), ["<", "<=", ">", ">="]);
    if (e.k === "bin" && ["<", "<=", ">", ">="].includes(e.op) && e.l.k === "bin" && ["<", "<=", ">", ">="].includes(e.l.op)) {
      this.hinweise.push({ zeile: e.zeile, text: "Mehrfachvergleiche wie 0 < x < 10 rechnen in C++ anders als in Mathe. Schreibe (0 < x) && (x < 10)." });
    }
    return e;
  }
  additiv() {
    return this.binaer(() => this.multiplikativ(), ["+", "-"]);
  }
  multiplikativ() {
    return this.binaer(() => this.unaer(), ["*", "/", "%"]);
  }
  unaer() {
    const k = this.akt();
    if (k.t === "op" && ["!", "-", "+"].includes(k.v)) {
      this.nimm();
      const e = this.unaer();
      return { k: "un", op: k.v, e, zeile: k.zeile, ruf: e.ruf };
    }
    if (k.t === "op" && (k.v === "++" || k.v === "--")) {
      this.nimm();
      const e = this.unaer();
      pruefeZiel(e, this);
      return { k: "pre", op: k.v, e, zeile: k.zeile, ruf: e.ruf };
    }
    if (k.t === "op" && (k.v === "&" || k.v === "*")) {
      this.fehler("Zeiger (* und &) unterstützt das Code-Labor nicht.");
    }
    // Typumwandlung (int) x oder (double) x
    if (this.ist("(") && this.istTypStart(1)) {
      this.nimm();
      const typ = this.typ();
      this.erwarte(")", "nach dem Datentyp der Umwandlung");
      const e = this.unaer();
      return { k: "cast", typ, e, zeile: k.zeile, ruf: e.ruf };
    }
    if (k.t === "wort" && k.v === "static_cast") {
      this.nimm();
      this.erwarte("<");
      const typ = this.typ();
      this.erwarte(">");
      this.erwarte("(");
      const e = this.ausdruck();
      this.erwarte(")");
      return { k: "cast", typ, e, zeile: k.zeile, ruf: e.ruf };
    }
    return this.postfix();
  }
  postfix() {
    let e = this.primaer();
    for (;;) {
      const k = this.akt();
      if (this.ist("[")) {
        this.nimm();
        const i = this.ausdruck();
        this.erwarte("]", "nach dem Index");
        e = { k: "index", arr: e, idx: i, zeile: k.zeile, ruf: e.ruf || i.ruf };
        continue;
      }
      if (this.ist("++") || this.ist("--")) {
        this.nimm();
        pruefeZiel(e, this);
        e = { k: "post", op: k.v, e, zeile: k.zeile, ruf: e.ruf };
        continue;
      }
      if (this.ist(".") || this.ist("->")) {
        this.fehler("Der Punkt- bzw. Pfeiloperator (z. B. text.length()) wird im Code-Labor nicht unterstützt.");
      }
      return e;
    }
  }
  primaer() {
    const k = this.akt();
    if (k.t === "zahl") {
      this.nimm();
      return { k: "zahl", v: k.v, komma: k.komma, zeile: k.zeile };
    }
    if (k.t === "text") {
      this.nimm();
      let v = k.v;
      // "abc" "def" werden zusammengefügt
      while (this.akt().t === "text") {
        v += this.nimm().v;
      }
      return { k: "text", v, zeile: k.zeile };
    }
    if (k.t === "zeichen") {
      this.nimm();
      return { k: "zeichen", v: k.v, zeile: k.zeile };
    }
    if (this.ist("(")) {
      this.nimm();
      const e = this.ausdruck();
      this.erwarte(")", "– zu jeder ( gehört eine )");
      return e;
    }
    if (k.t === "wort") {
      if (k.v === "true" || k.v === "false") {
        this.nimm();
        return { k: "bool", v: k.v === "true", zeile: k.zeile };
      }
      if (k.v === "NULL" || k.v === "nullptr") {
        this.nimm();
        return { k: "zahl", v: 0, komma: false, zeile: k.zeile };
      }
      if (k.v === "RAND_MAX") {
        this.nimm();
        return { k: "zahl", v: 2147483647, komma: false, zeile: k.zeile };
      }
      if (k.v === "M_PI") {
        this.nimm();
        return { k: "zahl", v: Math.PI, komma: true, zeile: k.zeile };
      }
      if (k.v === "std" && this.ist("::", 1)) {
        this.p += 2;
        return this.primaer();
      }
      if (k.v === "cout" || k.v === "cin") {
        this.fehler(`${k.v} kann nur am Anfang einer Anweisung stehen.`);
      }
      if (NICHT_UNTERSTUETZT[k.v]) {
        this.fehler(`${NICHT_UNTERSTUETZT[k.v]} unterstützt das Code-Labor (noch) nicht.`);
      }
      if (TYP_WOERTER.has(k.v)) {
        this.fehler(`Hier steht der Datentyp ${k.v}, aber eine Deklaration ist an dieser Stelle nicht möglich.`);
      }
      this.nimm();
      if (this.ist("(")) {
        return this.aufruf(k);
      }
      const v = this.suche(k.v);
      if (!v) {
        if (this.funktionen.has(k.v) || BUILTINS[k.v] !== undefined) {
          this.fehler(`${k.v} ist eine Funktion – beim Aufruf gehören Klammern dazu: ${k.v}(…).`, k.zeile);
        }
        const aehnlich = [...this.bereiche.flatMap((b) => [...b.keys()])].find((n) => n.toLowerCase() === k.v.toLowerCase());
        this.fehler(`„${k.v}“ ist nicht deklariert.${aehnlich ? ` Meinst du „${aehnlich}“? Groß-/Kleinschreibung beachten!` : " Tippfehler oder Deklaration vergessen?"}`, k.zeile);
      }
      return { k: "var", name: k.v, zeile: k.zeile, typ: v.typ };
    }
    if (k.t === "ende") {
      this.fehler("Das Programm endet mitten in einem Ausdruck.", this.vorige().zeile);
    }
    this.fehler(`Unerwartet: ${this.zeigen(k)}.`);
  }
  aufruf(k) {
    this.erwarte("(");
    const args = [];
    while (!this.ist(")")) {
      if (args.length) {
        this.erwarte(",", "zwischen den Argumenten");
      }
      args.push(this.zuweisung());
    }
    this.erwarte(")", `am Ende des Aufrufs von ${k.v}()`);
    if (this.suche(k.v) && !this.funktionen.has(k.v)) {
      this.fehler(`„${k.v}“ ist eine Variable, keine Funktion.`, k.zeile);
    }
    const f = this.funktionen.get(k.v);
    if (f) {
      f.benutzt = true;
      const pflicht = f.params.filter((p) => !p.standard).length;
      if (args.length < pflicht || args.length > f.params.length) {
        this.fehler(`${k.v}() erwartet ${f.params.length} Argument(e), hier stehen ${args.length}.`, k.zeile);
      }
      f.params.forEach((p, i) => {
        if (p.ref && args[i] && args[i].k !== "var" && args[i].k !== "index") {
          this.fehler(`Für den Parameter ${p.name} von ${k.v}() muss eine Variable übergeben werden (call by reference).`, k.zeile);
        }
      });
      return { k: "ruf", name: k.v, args, zeile: k.zeile, ruf: true, eigen: true };
    }
    if (BUILTINS[k.v] !== undefined) {
      const soll = BUILTINS[k.v];
      if (args.length !== soll && !(k.v === "time" && args.length === 0) && !(k.v === "round" && args.length === 1)) {
        this.fehler(`${k.v}() erwartet ${soll} Argument(e), hier stehen ${args.length}.`, k.zeile);
      }
      return { k: "ruf", name: k.v, args, zeile: k.zeile, ruf: args.some((a) => a.ruf) };
    }
    if (k.v === "main") {
      this.fehler("main() ruft man nicht selbst auf.", k.zeile);
    }
    this.fehler(`Die Funktion ${k.v}() ist nicht deklariert. Steht sie vielleicht erst hinter main()? Dann vor main() einen Prototyp schreiben (Skript S. 42).`, k.zeile);
  }
}

// Ist ein Ausdruck (vermutlich) eine Gleitpunktzahl? Für den Hinweis bei ==
function istGleitpunkt(e) {
  switch (e.k) {
    case "zahl":
      return !!e.komma;
    case "var":
      return !!(e.typ && e.typ.basis === "double" && !(e.typ.dims && e.typ.dims.length));
    case "index": {
      let x = e;
      while (x.k === "index") {
        x = x.arr;
      }
      return !!(x.typ && x.typ.basis === "double");
    }
    case "bin":
      return ["+", "-", "*", "/"].includes(e.op) && (istGleitpunkt(e.l) || istGleitpunkt(e.r));
    case "un":
      return e.op !== "!" && istGleitpunkt(e.e);
    case "cast":
      return e.typ.basis === "double";
    case "ruf":
      return ["sqrt", "pow", "fabs", "floor", "ceil", "round", "trunc", "sin", "cos", "tan", "log", "log10", "exp"].includes(e.name);
    case "pre":
    case "post":
    case "zuw":
      return istGleitpunkt(e.k === "zuw" ? e.ziel : e.e);
    default:
      return false;
  }
}

// Zuweisungsziel prüfen: Variable oder Array-Element, keine Konstante
function pruefeZiel(e, parser) {
  if (e.k === "var") {
    if (e.typ && e.typ.konst) {
      parser.fehler(`${e.name} ist eine Konstante (const) und kann nicht geändert werden.`, e.zeile);
    }
    if (e.typ && e.typ.dims && e.typ.dims.length) {
      parser.fehler(`Einem ganzen Array kann man nichts zuweisen – nur einzelnen Elementen wie ${e.name}[0].`, e.zeile);
    }
    return;
  }
  if (e.k === "index") {
    return;
  }
  parser.fehler("Links vom = (bzw. bei ++/--) muss eine Variable stehen.", e.zeile);
}

// Wert eines konstanten Ausdrucks (Array-Größe, case) oder null
function konstWert(e, parser) {
  switch (e.k) {
    case "zahl":
      return e.v;
    case "zeichen":
      return e.v;
    case "bool":
      return e.v ? 1 : 0;
    case "un": {
      const w = konstWert(e.e, parser);
      return w === null ? null : e.op === "-" ? -w : e.op === "!" ? (w ? 0 : 1) : w;
    }
    case "bin": {
      const a = konstWert(e.l, parser);
      const b = konstWert(e.r, parser);
      if (a === null || b === null) {
        return null;
      }
      switch (e.op) {
        case "+":
          return a + b;
        case "-":
          return a - b;
        case "*":
          return a * b;
        case "/":
          return b === 0 ? null : Math.trunc(a / b);
        case "%":
          return b === 0 ? null : a % b;
        default:
          return null;
      }
    }
    case "var": {
      const v = parser.suche(e.name);
      if (v && v.typ.konst && v.konstWert !== undefined) {
        return v.konstWert;
      }
      return null;
    }
    default:
      return null;
  }
}

// Konstanten merken, damit sie als Array-Größe taugen
const _deklariere = CppParser.prototype.deklarationRest;
CppParser.prototype.deklarationRest = function (typ, zeile, global) {
  const d = _deklariere.call(this, typ, zeile, global);
  for (const v of d.vars) {
    if (v.typ.konst && v.init && !v.init.liste) {
      const w = konstWert(v.init, this);
      if (w !== null) {
        this.suche(v.name).konstWert = istGanzTyp(v.typ) ? Math.trunc(w) : w;
      }
    }
  }
  return d;
};

function cppUebersetze(quelltext) {
  const tokens = cppLexer(quelltext);
  const parser = new CppParser(tokens);
  return parser.programm();
}

// -----------------------------------------------------------------------------
// 4. Werte
// -----------------------------------------------------------------------------
// Ein Wert ist {t, v}: t = "int" | "double" | "char" | "bool" | "string"
function zahlVon(w) {
  if (w.t === "bool") {
    return w.v ? 1 : 0;
  }
  if (w.t === "string") {
    return NaN;
  }
  return w.v;
}

function wrapGanz(n, bits, unsigned) {
  if (!isFinite(n)) {
    return 0;
  }
  n = Math.trunc(n);
  if (bits >= 64) {
    return n;
  }
  const m = 2 ** bits;
  n = ((n % m) + m) % m;
  if (!unsigned && n >= m / 2) {
    n -= m;
  }
  return n;
}

// Wert in den Typ einer Variablen umwandeln (Zuweisung)
function wandle(w, typ, zeile) {
  switch (typ.basis) {
    case "int":
      if (w.t === "string") {
        throw new CppFehler("Ein Text kann keiner Ganzzahl-Variablen zugewiesen werden.", zeile);
      }
      return typ.bits >= 64 ? { t: "int", v: wrapGanz(zahlVon(w), 64), lang64: true } : { t: "int", v: wrapGanz(zahlVon(w), typ.bits, typ.unsigned) };
    case "char":
      if (w.t === "string") {
        throw new CppFehler("Ein Text in \"…\" passt nicht in ein char – für ein einzelnes Zeichen 'a' schreiben.", zeile);
      }
      return { t: "char", v: wrapGanz(zahlVon(w), 8, typ.unsigned) };
    case "double": {
      if (w.t === "string") {
        throw new CppFehler("Ein Text kann keiner Gleitpunkt-Variablen zugewiesen werden.", zeile);
      }
      const n = zahlVon(w);
      return { t: "double", v: typ.float ? Math.fround(n) : n };
    }
    case "bool":
      if (w.t === "string") {
        throw new CppFehler("Ein Text kann keiner bool-Variablen zugewiesen werden.", zeile);
      }
      return { t: "bool", v: zahlVon(w) !== 0 };
    case "string":
      if (w.t === "string") {
        return { t: "string", v: w.v };
      }
      if (w.t === "char") {
        return { t: "string", v: String.fromCharCode(w.v & 0xff) };
      }
      throw new CppFehler("Eine Zahl kann keinem string zugewiesen werden.", zeile);
    default:
      throw new CppFehler(`Unbekannter Datentyp ${typ.name}.`, zeile);
  }
}

// Ausgabe einer Gleitpunktzahl wie printf("%g") mit precision Stellen
function formatG(x, p) {
  if (!isFinite(x)) {
    return isNaN(x) ? "nan" : x > 0 ? "inf" : "-inf";
  }
  if (x === 0) {
    return Object.is(x, -0) ? "-0" : "0";
  }
  p = Math.max(1, p);
  const exp = Number(x.toExponential(p - 1).split("e")[1]);
  if (exp < -4 || exp >= p) {
    let [m, e] = x.toExponential(p - 1).split("e");
    if (m.indexOf(".") >= 0) {
      m = m.replace(/0+$/, "").replace(/\.$/, "");
    }
    const en = Number(e);
    return `${m}e${en < 0 ? "-" : "+"}${String(Math.abs(en)).padStart(2, "0")}`;
  }
  let s = x.toFixed(Math.max(0, p - 1 - exp));
  if (s.indexOf(".") >= 0) {
    s = s.replace(/0+$/, "").replace(/\.$/, "");
  }
  return s;
}
function formatE(x, p) {
  if (!isFinite(x)) {
    return formatG(x, p);
  }
  const [m, e] = x.toExponential(p).split("e");
  const en = Number(e);
  return `${m}e${en < 0 ? "-" : "+"}${String(Math.abs(en)).padStart(2, "0")}`;
}

// Darstellung im Speicher (Stack-Ansicht)
function anzeigeWert(w) {
  if (w === undefined) {
    return undefined;
  }
  switch (w.t) {
    case "int":
      return String(w.v);
    case "double": {
      const s = formatG(w.v, 10);
      return /^-?\d+$/.test(s) ? s + ".0" : s;
    }
    case "char": {
      const c = w.v & 0xff;
      if (c === 10) {
        return "'\\n'";
      }
      if (c === 0) {
        return "'\\0'";
      }
      if (c < 32) {
        return `(${c})`;
      }
      return `'${String.fromCharCode(c)}'`;
    }
    case "bool":
      return w.v ? "true" : "false";
    case "string":
      return `"${w.v}"`;
    default:
      return "?";
  }
}

// -----------------------------------------------------------------------------
// 5. Laufzeit: Ausführung als Generator, jeder yield = ein Schritt
// -----------------------------------------------------------------------------
const CPP_MAX_TIEFE = 200;

class CppMaschine {
  constructor(prog, eingabeText) {
    this.prog = prog;
    this.eingabe = String(eingabeText || "")
      .split(/\s+/)
      .filter((x) => x.length);
    this.eingabePos = 0;
    this.konsole = []; // [{text, ein}]
    this.cout = ""; // nur die Programmausgabe (für die Prüfung)
    this.global = { name: "global", titel: "Globale Variablen", bereiche: [[]] };
    this.rahmen = []; // Stack
    this.fmt = { fixed: false, scientific: false, precision: 6, width: 0, fill: " ", left: false, boolalpha: false };
    this.zufall = 1;
    this.beendet = false;
  }

  // --- Speicher --------------------------------------------------------------------
  aktRahmen() {
    return this.rahmen[this.rahmen.length - 1];
  }
  finde(name, zeile) {
    const r = this.aktRahmen();
    if (r) {
      for (let i = r.bereiche.length - 1; i >= 0; i--) {
        const b = r.bereiche[i];
        for (let j = b.length - 1; j >= 0; j--) {
          if (b[j].name === name) {
            return b[j];
          }
        }
      }
    }
    for (const v of this.global.bereiche[0]) {
      if (v.name === name) {
        return v;
      }
    }
    throw new CppFehler(`Die Variable „${name}“ gibt es hier nicht (mehr) – sie ist außerhalb ihres Blocks.`, zeile);
  }
  anlegen(name, typ, wert, param, zeile) {
    const r = this.aktRahmen() || this.global;
    const v = { name, typ, wert, param: !!param, zeile };
    r.bereiche[r.bereiche.length - 1].push(v);
    return v;
  }
  leeresArray(typ, global) {
    const null0 = () => (global ? wandle({ t: "int", v: 0 }, typ) : undefined);
    if (typ.basis === "string") {
      // Strings sind auch im Array mit "" vorbelegt
      const leer = () => ({ t: "string", v: "" });
      return typ.dims.length === 2 ? Array.from({ length: typ.dims[0] }, () => Array.from({ length: typ.dims[1] }, leer)) : Array.from({ length: typ.dims[0] }, leer);
    }
    if (typ.dims.length === 2) {
      return Array.from({ length: typ.dims[0] }, () => Array.from({ length: typ.dims[1] }, null0));
    }
    return Array.from({ length: typ.dims[0] }, null0);
  }

  // --- Ein- und Ausgabe ------------------------------------------------------------
  schreibe(text) {
    this.cout += text;
    const letztes = this.konsole[this.konsole.length - 1];
    if (letztes && !letztes.ein) {
      letztes.text += text;
    } else {
      this.konsole.push({ text, ein: false });
    }
  }
  ausgabeText(w) {
    let s;
    switch (w.t) {
      case "int":
        s = String(w.v);
        break;
      case "char":
        s = String.fromCharCode(w.v & 0xff);
        break;
      case "bool":
        s = this.fmt.boolalpha ? (w.v ? "true" : "false") : w.v ? "1" : "0";
        break;
      case "string":
        s = w.v;
        break;
      case "double":
        s = this.fmt.fixed ? (isFinite(w.v) ? w.v.toFixed(Math.min(this.fmt.precision, 100)) : formatG(w.v, 6)) : this.fmt.scientific ? formatE(w.v, this.fmt.precision) : formatG(w.v, this.fmt.precision || 6);
        break;
      default:
        s = "?";
    }
    if (this.fmt.width > s.length) {
      const pad = this.fmt.fill.repeat(this.fmt.width - s.length);
      s = this.fmt.left ? s + pad : pad + s;
    }
    this.fmt.width = 0; // setw gilt nur für die nächste Ausgabe
    return s;
  }
  lies(typ, zeile) {
    if (this.eingabePos >= this.eingabe.length) {
      throw new CppFehler("cin wartet auf eine Eingabe, aber im Feld „Eingabe (cin)“ stehen keine Werte mehr. Trage dort (weitere) Werte ein, getrennt durch Leerzeichen.", zeile, "eingabe");
    }
    const roh = this.eingabe[this.eingabePos++];
    this.konsole.push({ text: roh + "\n", ein: true });
    switch (typ.basis) {
      case "int": {
        const m = roh.match(/^[-+]?\d+/);
        if (!m) {
          throw new CppFehler(`Die Eingabe „${roh}“ ist keine ganze Zahl. (In echtem C++ geht cin dann in einen Fehlerzustand.)`, zeile, "eingabe");
        }
        if (m[0].length < roh.length) {
          // Rest (z. B. ".5" bei 2.5) bleibt für das nächste cin übrig
          this.eingabe.splice(this.eingabePos, 0, roh.slice(m[0].length));
          this.konsole[this.konsole.length - 1].text = m[0] + "\n";
        }
        return wandle({ t: "int", v: Number(m[0]) }, typ, zeile);
      }
      case "double": {
        const t = roh.replace(",", ".");
        const m = t.match(/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?/);
        if (!m) {
          throw new CppFehler(`Die Eingabe „${roh}“ ist keine Zahl. Tipp: Kommazahlen mit Punkt eingeben, z. B. 1.5`, zeile, "eingabe");
        }
        if (roh.indexOf(",") >= 0) {
          throw new CppFehler(`Die Eingabe „${roh}“ enthält ein Komma. C++ liest Kommazahlen mit Punkt: ${t}`, zeile, "eingabe");
        }
        return wandle({ t: "double", v: Number(m[0]) }, typ, zeile);
      }
      case "char": {
        if (roh.length > 1) {
          this.eingabe.splice(this.eingabePos, 0, roh.slice(1));
          this.konsole[this.konsole.length - 1].text = roh[0] + "\n";
        }
        return { t: "char", v: roh.charCodeAt(0) & 0xff };
      }
      case "bool":
        return { t: "bool", v: roh !== "0" };
      case "string":
        return { t: "string", v: roh };
      default:
        throw new CppFehler("In diese Variable kann cin nicht einlesen.", zeile);
    }
  }

  // --- Ausdrücke ohne Funktionsaufruf (schnell, ohne Generator) -------------------
  ort(e) {
    // liefert {lese(), schreibe(w), typ, name}
    if (e.k === "var") {
      const v = this.finde(e.name, e.zeile);
      return {
        typ: v.typ,
        name: e.name,
        lese: () => {
          if (v.typ.dims && v.typ.dims.length) {
            return { t: "array", v: v.wert, typ: v.typ };
          }
          if (v.wert === undefined) {
            throw new CppFehler(`${e.name} wird gelesen, hat aber noch keinen Wert (nicht initialisiert). In echtem C++ stünde hier ein zufälliger Wert aus dem Speicher.`, e.zeile, "init");
          }
          return v.wert;
        },
        schreibe: (w) => {
          v.wert = wandle(w, v.typ, e.zeile);
          return v.wert;
        },
      };
    }
    if (e.k === "index") {
      // a[i] oder a[i][j]
      const kette = [];
      let x = e;
      while (x.k === "index") {
        kette.unshift(x.idx);
        x = x.arr;
      }
      if (x.k !== "var") {
        throw new CppFehler("Nur Arrays haben einen Index [ ].", e.zeile);
      }
      const v = this.finde(x.name, e.zeile);
      if (!v.typ.dims || !v.typ.dims.length) {
        throw new CppFehler(`${x.name} ist kein Array – [ ] geht hier nicht.`, e.zeile);
      }
      if (kette.length !== v.typ.dims.length) {
        throw new CppFehler(`${x.name} hat ${v.typ.dims.length} Dimension(en), hier stehen ${kette.length} Indizes.`, e.zeile);
      }
      const idx = kette.map((k) => this.wert(k));
      return this.elementOrt(v, x.name, idx, e.zeile);
    }
    throw new CppFehler("Hier muss eine Variable stehen.", e.zeile);
  }
  elementOrt(v, name, idxWerte, zeile) {
    const idx = idxWerte.map((w) => {
      if (w.t === "double") {
        throw new CppFehler(`Der Index von ${name} muss eine ganze Zahl sein.`, zeile);
      }
      return zahlVon(w);
    });
    let feld = v.wert;
    const groessen = v.typ.dims[0] === null ? [feld.length] : v.typ.dims;
    for (let d = 0; d < idx.length; d++) {
      const g = d === 0 ? feld.length : groessen[d];
      if (idx[d] < 0 || idx[d] >= g) {
        throw new CppFehler(
          `Index ${idx[d]} liegt außerhalb von ${name}: erlaubt sind 0 bis ${g - 1}. In echtem C++ kommt keine Fehlermeldung – es wird fremder Speicher überschrieben (Skript S. 35).`,
          zeile,
          "index"
        );
      }
    }
    const elTyp = Object.assign({}, v.typ, { dims: [] });
    const text = `${name}[${idx.join("][")}]`;
    const holeFeld = () => (idx.length === 2 ? feld[idx[0]] : feld);
    const i = idx[idx.length - 1];
    return {
      typ: elTyp,
      name: text,
      lese: () => {
        const w = holeFeld()[i];
        if (w === undefined) {
          throw new CppFehler(`${text} wird gelesen, hat aber noch keinen Wert (nicht initialisiert).`, zeile, "init");
        }
        return w;
      },
      schreibe: (w) => {
        holeFeld()[i] = wandle(w, elTyp, zeile);
        return holeFeld()[i];
      },
    };
  }

  wert(e) {
    switch (e.k) {
      case "zahl":
        return e.komma ? { t: "double", v: e.v } : { t: "int", v: e.v, lang64: Math.abs(e.v) > 2147483647 };
      case "text":
        return { t: "string", v: e.v };
      case "zeichen":
        return { t: "char", v: e.v };
      case "bool":
        return { t: "bool", v: e.v };
      case "var":
      case "index":
        return this.ort(e).lese();
      case "zuw": {
        const o = this.ort(e.ziel);
        let w = this.wert(e.wert);
        if (e.op !== "=") {
          w = this.rechne(e.op[0], o.lese(), w, e.zeile);
        }
        return o.schreibe(w);
      }
      case "pre":
      case "post": {
        const o = this.ort(e.e);
        const alt = o.lese();
        if (alt.t === "string") {
          throw new CppFehler("++ und -- gehen nicht mit Text.", e.zeile);
        }
        const neu = o.schreibe({ t: alt.t === "double" ? "double" : "int", v: zahlVon(alt) + (e.op === "++" ? 1 : -1) });
        return e.k === "pre" ? neu : alt;
      }
      case "un":
        return this.unaerOp(e.op, this.wert(e.e), e.zeile);
      case "bin":
        if (e.op === "&&") {
          return { t: "bool", v: this.wahr(this.wert(e.l), e.zeile) && this.wahr(this.wert(e.r), e.zeile) };
        }
        if (e.op === "||") {
          return { t: "bool", v: this.wahr(this.wert(e.l), e.zeile) || this.wahr(this.wert(e.r), e.zeile) };
        }
        return this.rechne(e.op, this.wert(e.l), this.wert(e.r), e.zeile);
      case "cond":
        return this.wahr(this.wert(e.b), e.zeile) ? this.wert(e.j) : this.wert(e.n);
      case "cast":
        return wandle(this.wert(e.e), Object.assign({}, e.typ, { dims: [] }), e.zeile);
      case "komma": {
        let w;
        for (const x of e.liste) {
          w = this.wert(x);
        }
        return w;
      }
      case "ruf":
        return this.eingebaut(e.name, e.args.map((a) => this.wert(a)), e.zeile);
      default:
        throw new CppFehler("Unbekannter Ausdruck.", e.zeile);
    }
  }

  unaerOp(op, w, zeile) {
    if (op === "!") {
      return { t: "bool", v: !this.wahr(w, zeile) };
    }
    if (w.t === "string" || w.t === "array") {
      throw new CppFehler("Ein Vorzeichen geht nur bei Zahlen.", zeile);
    }
    const n = zahlVon(w);
    if (w.t === "double") {
      return { t: "double", v: op === "-" ? -n : n };
    }
    return { t: "int", v: w.lang64 ? (op === "-" ? -n : n) : wrapGanz(op === "-" ? -n : n, 32), lang64: w.lang64 };
  }

  wahr(w, zeile) {
    if (w.t === "string") {
      throw new CppFehler("Ein Text ist keine Bedingung.", zeile);
    }
    if (w.t === "array") {
      throw new CppFehler("Ein ganzes Array ist keine Bedingung.", zeile);
    }
    return zahlVon(w) !== 0;
  }

  rechne(op, a, b, zeile) {
    if (a.t === "array" || b.t === "array") {
      throw new CppFehler("Mit einem ganzen Array kann man nicht rechnen – nur mit Elementen wie feld[i].", zeile);
    }
    if (a.t === "string" || b.t === "string") {
      if (op === "+" && (a.t === "string" || a.t === "char") && (b.t === "string" || b.t === "char")) {
        const s = (w) => (w.t === "char" ? String.fromCharCode(w.v & 0xff) : w.v);
        return { t: "string", v: s(a) + s(b) };
      }
      if (a.t === "string" && b.t === "string") {
        switch (op) {
          case "==":
            return { t: "bool", v: a.v === b.v };
          case "!=":
            return { t: "bool", v: a.v !== b.v };
          case "<":
            return { t: "bool", v: a.v < b.v };
          case "<=":
            return { t: "bool", v: a.v <= b.v };
          case ">":
            return { t: "bool", v: a.v > b.v };
          case ">=":
            return { t: "bool", v: a.v >= b.v };
          default:
        }
      }
      throw new CppFehler(`Den Operator ${op} gibt es nicht für Text${a.t !== b.t ? " und Zahl" : ""}.`, zeile);
    }
    const x = zahlVon(a);
    const y = zahlVon(b);
    const gleit = a.t === "double" || b.t === "double";
    switch (op) {
      case "+":
      case "-":
      case "*": {
        const r = op === "+" ? x + y : op === "-" ? x - y : x * y;
        return gleit ? { t: "double", v: r } : this.ganzWert(r, a, b);
      }
      case "/":
        if (gleit) {
          return { t: "double", v: x / y };
        }
        if (y === 0) {
          throw new CppFehler("Division durch 0! Bei Ganzzahlen stürzt das Programm hier ab.", zeile);
        }
        return this.ganzWert(Math.trunc(x / y), a, b);
      case "%":
        if (gleit) {
          throw new CppFehler("Der Modulo-Operator % geht nur mit Ganzzahlen (Skript S. 16).", zeile);
        }
        if (y === 0) {
          throw new CppFehler("Modulo durch 0! Das Programm stürzt hier ab.", zeile);
        }
        return this.ganzWert(x % y, a, b);
      case "==":
        return { t: "bool", v: x === y };
      case "!=":
        return { t: "bool", v: x !== y };
      case "<":
        return { t: "bool", v: x < y };
      case "<=":
        return { t: "bool", v: x <= y };
      case ">":
        return { t: "bool", v: x > y };
      case ">=":
        return { t: "bool", v: x >= y };
      default:
        throw new CppFehler(`Operator ${op} wird nicht unterstützt.`, zeile);
    }
  }
  // Ganzzahl-Ergebnis: int läuft bei 32 Bit über, long long nicht
  ganz(r, a, b) {
    return a.lang64 || b.lang64 ? r : wrapGanz(r, 32);
  }
  ganzWert(r, a, b) {
    return { t: "int", v: this.ganz(r, a, b), lang64: !!(a.lang64 || b.lang64) };
  }

  eingebaut(name, a, zeile) {
    const n = (i) => {
      if (a[i].t === "string") {
        throw new CppFehler(`${name}() rechnet mit Zahlen, nicht mit Text.`, zeile);
      }
      return zahlVon(a[i]);
    };
    const d = (v) => ({ t: "double", v });
    switch (name) {
      case "sqrt":
        if (n(0) < 0) {
          return d(NaN);
        }
        return d(Math.sqrt(n(0)));
      case "pow":
        return d(Math.pow(n(0), n(1)));
      case "abs":
        return a[0].t === "double" ? d(Math.abs(n(0))) : { t: "int", v: Math.abs(n(0)) };
      case "fabs":
        return d(Math.abs(n(0)));
      case "floor":
        return d(Math.floor(n(0)));
      case "ceil":
        return d(Math.ceil(n(0)));
      case "round":
        return d(n(0) < 0 ? -Math.round(-n(0)) : Math.round(n(0)));
      case "trunc":
        return d(Math.trunc(n(0)));
      case "sin":
        return d(Math.sin(n(0)));
      case "cos":
        return d(Math.cos(n(0)));
      case "tan":
        return d(Math.tan(n(0)));
      case "log":
        return d(Math.log(n(0)));
      case "log10":
        return d(Math.log10(n(0)));
      case "exp":
        return d(Math.exp(n(0)));
      case "min":
      case "max": {
        const r = name === "min" ? Math.min(n(0), n(1)) : Math.max(n(0), n(1));
        return a[0].t === "double" || a[1].t === "double" ? d(r) : { t: "int", v: r };
      }
      case "rand":
        // einfacher Zufallsgenerator (wie in vielen C-Bibliotheken)
        this.zufall = (Math.imul(this.zufall, 1103515245) + 12345) >>> 0;
        return { t: "int", v: (this.zufall >>> 1) & 0x7fffffff };
      case "srand":
        this.zufall = n(0) >>> 0;
        return { t: "void" };
      case "time":
        return { t: "int", v: Math.floor(Date.now() / 1000) };
      case "system":
      case "getchar":
      case "_getch":
      case "getch":
        return { t: "int", v: 0 };
      case "exit":
        this.beendet = true;
        throw { exit: true };
      default:
        throw new CppFehler(`Unbekannte Funktion ${name}().`, zeile);
    }
  }

  // Bedingungen einmal auswerten und die tatsächlich verwendeten Werte mitführen.
  *bedingungAuswerten(e, zeile) {
    if (e.k === "bin" && (e.op === "&&" || e.op === "||")) {
      const links = yield* this.bedingungAuswerten(e.l, zeile);
      const kurz = e.op === "&&" ? !links.ergebnis : links.ergebnis;
      const rechts = kurz ? null : yield* this.bedingungAuswerten(e.r, zeile);
      return {
        ergebnis: kurz ? links.ergebnis : rechts.ergebnis,
        ausdruck: "(" + links.ausdruck + ") " + e.op + " " + (rechts ? "(" + rechts.ausdruck + ")" : "…"),
      };
    }
    if (e.k === "bin" && ["<", "<=", ">", ">=", "==", "!="].includes(e.op)) {
      const links = yield* this.wertG(e.l);
      const rechts = yield* this.wertG(e.r);
      const wert = this.rechne(e.op, links, rechts, e.zeile);
      return {
        ergebnis: this.wahr(wert, zeile),
        ausdruck: anzeigeWert(links) + " " + e.op + " " + anzeigeWert(rechts),
      };
    }
    const wert = yield* this.wertG(e);
    return { ergebnis: this.wahr(wert, zeile), ausdruck: anzeigeWert(wert) };
  }

  // --- Ausdrücke mit eigenen Funktionsaufrufen (Generator) ----------------------
  *wertG(e) {
    if (!e.ruf) {
      return this.wert(e);
    }
    switch (e.k) {
      case "ruf": {
        const args = [];
        for (const a of e.args) {
          args.push(yield* this.wertG(a));
        }
        if (!e.eigen) {
          return this.eingebaut(e.name, args, e.zeile);
        }
        return yield* this.rufe(e, args);
      }
      case "zuw": {
        const w0 = yield* this.wertG(e.wert);
        const o = this.ort(e.ziel);
        const w = e.op === "=" ? w0 : this.rechne(e.op[0], o.lese(), w0, e.zeile);
        return o.schreibe(w);
      }
      case "bin": {
        const a = yield* this.wertG(e.l);
        if (e.op === "&&") {
          return { t: "bool", v: this.wahr(a, e.zeile) && this.wahr(yield* this.wertG(e.r), e.zeile) };
        }
        if (e.op === "||") {
          return { t: "bool", v: this.wahr(a, e.zeile) || this.wahr(yield* this.wertG(e.r), e.zeile) };
        }
        const b = yield* this.wertG(e.r);
        return this.rechne(e.op, a, b, e.zeile);
      }
      case "un":
        return this.unaerOp(e.op, yield* this.wertG(e.e), e.zeile);
      case "cond":
        return this.wahr(yield* this.wertG(e.b), e.zeile) ? yield* this.wertG(e.j) : yield* this.wertG(e.n);
      case "cast":
        return wandle(yield* this.wertG(e.e), Object.assign({}, e.typ, { dims: [] }), e.zeile);
      case "komma": {
        let w;
        for (const x of e.liste) {
          w = yield* this.wertG(x);
        }
        return w;
      }
      case "index": {
        // Index enthält einen Aufruf: erst Indizes berechnen
        const kette = [];
        let x = e;
        while (x.k === "index") {
          kette.unshift(x.idx);
          x = x.arr;
        }
        const idx = [];
        for (const k of kette) {
          idx.push(yield* this.wertG(k));
        }
        return this.elementOrt(this.finde(x.name, e.zeile), x.name, idx, e.zeile).lese();
      }
      default:
        return this.wert(e);
    }
  }

  *rufe(e, args) {
    const f = this.prog.funktionen.get(e.name);
    if (this.rahmen.length >= CPP_MAX_TIEFE) {
      throw new CppFehler(`Mehr als ${CPP_MAX_TIEFE} Funktionsaufrufe ineinander – fehlt bei der Rekursion die Abbruchbedingung? (Stack Overflow)`, e.zeile, "endlos");
    }
    // Werte der Parameter (call by value), Arrays und &-Parameter als Verweis
    const werte = [];
    for (let i = 0; i < f.params.length; i++) {
      const p = f.params[i];
      if (i < args.length) {
        if (p.ref) {
          const ae = e.args[i];
          const ziel = ae.k === "var" ? this.finde(ae.name, e.zeile) : null;
          if (p.typ.dims && p.typ.dims.length) {
            if (!ziel || !ziel.typ.dims || !ziel.typ.dims.length) {
              throw new CppFehler(`Für ${p.name}[] muss ein Array übergeben werden.`, e.zeile);
            }
            werte.push({ verweis: ziel });
          } else if (ae.k === "var") {
            werte.push({ verweis: ziel });
          } else {
            werte.push({ verweisOrt: this.ort(ae) });
          }
        } else {
          if (args[i].t === "array") {
            throw new CppFehler(`Ein Array kann nur an einen Array-Parameter (z. B. int ${p.name}[]) übergeben werden.`, e.zeile);
          }
          werte.push({ wert: wandle(args[i], p.typ, e.zeile) });
        }
      } else {
        werte.push({ wert: wandle(this.wert(p.standard), p.typ, e.zeile) });
      }
    }
    const rahmen = { name: f.name, titel: `${f.name}(${f.params.map((p) => p.name).join(", ")})`, bereiche: [[]], zeile: f.zeile, ruf: e.zeile };
    this.rahmen.push(rahmen);
    f.params.forEach((p, i) => {
      const w = werte[i];
      if (w.verweis) {
        // Verweis: gleicher Speicher wie die übergebene Variable
        rahmen.bereiche[0].push({ name: p.name, typ: w.verweis.typ, param: true, zeile: p.zeile, verweisAuf: w.verweis.name, get wert() { return w.verweis.wert; }, set wert(x) { w.verweis.wert = x; } });
      } else if (w.verweisOrt) {
        const o = w.verweisOrt;
        rahmen.bereiche[0].push({ name: p.name, typ: o.typ, param: true, zeile: p.zeile, verweisAuf: o.name, get wert() { return o.lese(); }, set wert(x) { o.schreibe(x); } });
      } else {
          this.anlegen(p.name, p.typ, w.wert, true, p.zeile);
      }
    });
    yield { zeile: f.zeile, art: "aufruf", text: `Aufruf von ${f.name}()` };
    const sig = yield* this.block(f.rumpf, true);
    let rueck = { t: "void" };
    if (sig && sig.sig === "return") {
      rueck = sig.wert;
    } else if (f.typ.basis !== "void") {
      throw new CppFehler(`${f.name}() endet ohne return – es fehlt die Rückgabe eines Werts vom Typ ${f.typ.name}.`, f.zeileEnde || f.zeile);
    } else {
      rahmen.rueckgabe = undefined;
      yield { zeile: f.zeileEnde || f.zeile, art: "ende", text: `${f.name}() ist fertig` };
    }
    this.rahmen.pop();
    return rueck;
  }

  // --- Anweisungen -------------------------------------------------------------------
  // Rückgabe: undefined oder {sig: "break" | "continue" | "return", wert}
  *block(b, funktionsRumpf) {
    const r = this.aktRahmen();
    if (!funktionsRumpf) {
      r.bereiche.push([]);
    }
    try {
      for (const a of b.anweisungen) {
        const sig = yield* this.anweisung(a);
        if (sig) {
          return sig;
        }
      }
    } finally {
      if (!funktionsRumpf) {
        r.bereiche.pop();
      }
    }
    return undefined;
  }

  // Einzelne Anweisung als Rumpf bekommt einen eigenen Bereich
  *rumpf(a) {
    if (a.art === "block") {
      return yield* this.block(a);
    }
    return yield* this.anweisung(a);
  }

  *anweisung(a) {
    switch (a.art) {
      case "leer":
        return undefined;
      case "block":
        return yield* this.block(a);
      case "dekl":
        yield { zeile: a.zeile, art: "dekl" };
        for (const v of a.vars) {
          yield* this.deklariere(v, false);
        }
        return undefined;
      case "ausdruck":
        yield { zeile: a.zeile, art: "anw" };
        yield* this.wertG(a.e);
        return undefined;
      case "cout":
        yield { zeile: a.zeile, art: "cout" };
        for (const t of a.teile) {
          if (t.manip) {
            this.manipulator(t);
          } else {
            const w = yield* this.wertG(t.e);
            if (w.t === "array") {
              throw new CppFehler("Ein ganzes Array kann cout nicht ausgeben – nur einzelne Elemente (z. B. in einer for-Schleife).", a.zeile);
            }
            if (w.t === "void") {
              throw new CppFehler("Diese Funktion ist void und liefert nichts, was man ausgeben könnte.", a.zeile);
            }
            this.schreibe(this.ausgabeText(w));
          }
        }
        return undefined;
      case "cin":
        yield { zeile: a.zeile, art: "cin" };
        for (const z of a.ziele) {
          const o = this.ort(z);
          while (this.interaktiv && this.eingabePos >= this.eingabe.length) {
            yield { zeile: a.zeile, art: "warte", text: "cin wartet auf eine Eingabe" };
          }
          o.schreibe(this.lies(o.typ, a.zeile));
        }
        return undefined;
      case "if": {
        const bed = yield* this.bedingungAuswerten(a.bed, a.zeile);
        const b = bed.ergebnis;
        yield { zeile: a.zeile, art: "if", ergebnis: b, vergleich: bed.ausdruck };
        if (b) {
          return yield* this.rumpf(a.dann);
        }
        if (a.sonst) {
          return yield* this.rumpf(a.sonst);
        }
        return undefined;
      }
      case "while":
        for (;;) {
          const bed = yield* this.bedingungAuswerten(a.bed, a.zeile);
          const b = bed.ergebnis;
          yield { zeile: a.zeile, art: "bed", ergebnis: b, vergleich: bed.ausdruck };
          if (!b) {
            return undefined;
          }
          const sig = yield* this.rumpf(a.rumpf);
          if (sig && sig.sig === "break") {
            return undefined;
          }
          if (sig && sig.sig === "return") {
            return sig;
          }
        }
      case "dowhile":
        for (;;) {
          const sig = yield* this.rumpf(a.rumpf);
          if (sig && sig.sig === "break") {
            return undefined;
          }
          if (sig && sig.sig === "return") {
            return sig;
          }
          const bed = yield* this.bedingungAuswerten(a.bed, a.zeileEnde);
          const b = bed.ergebnis;
          yield { zeile: a.zeileEnde, art: "bed", ergebnis: b, vergleich: bed.ausdruck };
          if (!b) {
            return undefined;
          }
        }
      case "for": {
        const r = this.aktRahmen();
        r.bereiche.push([]);
        try {
          yield { zeile: a.zeile, art: "for-start" };
          if (a.init) {
            if (a.init.art === "dekl") {
              for (const v of a.init.vars) {
                yield* this.deklariere(v, false);
              }
            } else {
              yield* this.wertG(a.init.e);
            }
          }
          let erster = true;
          for (;;) {
            if (!erster) {
              yield { zeile: a.zeile, art: "for-weiter" };
              if (a.weiter) {
                yield* this.wertG(a.weiter);
              }
            }
            erster = false;
            const bed = a.bed ? yield* this.bedingungAuswerten(a.bed, a.zeile) : { ergebnis: true, ausdruck: "true" };
            const b = bed.ergebnis;
            yield { zeile: a.zeile, art: "for-bedingung", ergebnis: b, vergleich: bed.ausdruck };
            if (!b) {
              return undefined;
            }
            const sig = yield* this.rumpf(a.rumpf);
            if (sig && sig.sig === "break") {
              return undefined;
            }
            if (sig && sig.sig === "return") {
              return sig;
            }
          }
        } finally {
          r.bereiche.pop();
        }
      }
      case "foreach": {
        const q = yield* this.wertG(a.quelle);
        if (q.t !== "array") {
          throw new CppFehler("Die foreach-Schleife (for (x : feld)) läuft nur über ein Array.", a.zeile);
        }
        const r = this.aktRahmen();
        r.bereiche.push([]);
        try {
          const v = this.anlegen(a.name, a.typ, undefined, false, a.zeile);
          for (let i = 0; ; i++) {
            const b = i < q.v.length;
            yield { zeile: a.zeile, art: "bed", ergebnis: b, vergleich: i + " < " + q.v.length };
            if (!b) break;
            if (q.v[i] === undefined) {
              throw new CppFehler(`Element ${i} des Arrays hat noch keinen Wert (nicht initialisiert).`, a.zeile, "init");
            }
            v.wert = wandle(q.v[i], a.typ, a.zeile);
            const sig = yield* this.rumpf(a.rumpf);
            if (sig && sig.sig === "break") {
              return undefined;
            }
            if (sig && sig.sig === "return") {
              return sig;
            }
          }
        } finally {
          r.bereiche.pop();
        }
        return undefined;
      }
      case "switch": {
        yield { zeile: a.zeile, art: "switch" };
        const w = yield* this.wertG(a.e);
        if (w.t === "double" || w.t === "string") {
          throw new CppFehler("switch geht nur mit Ganzzahlen oder Zeichen (Skript S. 25).", a.zeile);
        }
        const n = zahlVon(w);
        let start = a.faelle.findIndex((f) => !f.standard && f.wert === n);
        if (start < 0) {
          start = a.faelle.findIndex((f) => f.standard);
        }
        if (start < 0) {
          return undefined;
        }
        const r = this.aktRahmen();
        r.bereiche.push([]);
        try {
          for (let i = start; i < a.faelle.length; i++) {
            for (const x of a.faelle[i].anweisungen) {
              const sig = yield* this.anweisung(x);
              if (sig && sig.sig === "break") {
                return undefined;
              }
              if (sig) {
                return sig;
              }
            }
          }
        } finally {
          r.bereiche.pop();
        }
        return undefined;
      }
      case "break":
        yield { zeile: a.zeile, art: "sprung" };
        return { sig: "break" };
      case "continue":
        yield { zeile: a.zeile, art: "sprung" };
        return { sig: "continue" };
      case "return": {
        yield { zeile: a.zeile, art: "return" };
        const f = this.prog.funktionen.get(this.aktRahmen().name);
        let w = { t: "void" };
        if (a.e) {
          w = wandle(yield* this.wertG(a.e), Object.assign({}, f.typ, { dims: [] }), a.zeile);
        }
        this.aktRahmen().rueckgabe = w;
        yield { zeile: a.zeile, art: "rueckgabe", text: `Rückgabe ${anzeigeWert(w) || ""}` };
        return { sig: "return", wert: w };
      }
      default:
        throw new CppFehler("Unbekannte Anweisung.", a.zeile);
    }
  }

  *deklariere(v, global) {
    if (v.typ.dims && v.typ.dims.length) {
      const feld = this.leeresArray(v.typ, global);
      if (v.init && v.init.liste) {
        // Initialisierungsliste: Rest wird mit 0 gefüllt (Skript S. 33)
        const fuelle = (ziel, liste, typ) => {
          for (let i = 0; i < ziel.length; i++) {
            if (Array.isArray(ziel[i])) {
              const unter = liste[i] && liste[i].liste ? liste[i].liste : [];
              fuelle(ziel[i], unter, typ);
            } else {
              ziel[i] = i < liste.length ? wandle(this.wert(liste[i]), typ, v.zeile) : wandle({ t: "int", v: 0 }, typ.basis === "string" ? { basis: "int", bits: 32 } : typ, v.zeile);
              if (typ.basis === "string" && i >= liste.length) {
                ziel[i] = { t: "string", v: "" };
              }
            }
          }
        };
        const elTyp = Object.assign({}, v.typ, { dims: [] });
        if (v.typ.dims.length === 2 && v.init.liste.length && !v.init.liste[0].liste) {
          // flache Liste für 2D: zeilenweise verteilen
          const flach = v.init.liste;
          for (let z = 0; z < feld.length; z++) {
            for (let s = 0; s < feld[z].length; s++) {
              const k = z * feld[z].length + s;
              feld[z][s] = k < flach.length ? wandle(this.wert(flach[k]), elTyp, v.zeile) : wandle({ t: "int", v: 0 }, elTyp, v.zeile);
            }
          }
        } else {
          fuelle(feld, v.init.liste, elTyp);
        }
      }
      this.anlegen(v.name, v.typ, feld, false, v.zeile);
      return;
    }
    let w;
    if (v.init) {
      w = wandle(yield* this.wertG(v.init), v.typ, v.zeile);
    } else if (global) {
      w = v.typ.basis === "string" ? { t: "string", v: "" } : wandle({ t: "int", v: 0 }, v.typ, v.zeile);
    } else if (v.typ.basis === "string") {
      w = { t: "string", v: "" }; // string ist immer leer vorbelegt
    }
    this.anlegen(v.name, v.typ, w, false, v.zeile);
  }

  manipulator(t) {
    switch (t.manip) {
      case "endl":
        this.schreibe("\n");
        break;
      case "fixed":
        this.fmt.fixed = true;
        this.fmt.scientific = false;
        break;
      case "scientific":
        this.fmt.scientific = true;
        this.fmt.fixed = false;
        break;
      case "defaultfloat":
        this.fmt.scientific = false;
        this.fmt.fixed = false;
        break;
      case "left":
        this.fmt.left = true;
        break;
      case "right":
        this.fmt.left = false;
        break;
      case "boolalpha":
        this.fmt.boolalpha = true;
        break;
      case "noboolalpha":
        this.fmt.boolalpha = false;
        break;
      case "setprecision":
        this.fmt.precision = Math.max(0, zahlVon(this.wert(t.arg)));
        break;
      case "setw":
        this.fmt.width = Math.max(0, zahlVon(this.wert(t.arg)));
        break;
      case "setfill": {
        const w = this.wert(t.arg);
        this.fmt.fill = w.t === "char" ? String.fromCharCode(w.v) : String(zahlVon(w));
        break;
      }
      default:
    }
  }

  // Hauptprogramm
  *start() {
    for (const g of this.prog.globale) {
      for (const v of g.vars) {
        yield* this.deklariere(v, true);
      }
    }
    const main = this.prog.funktionen.get("main");
    try {
      yield* this.rufe({ name: "main", args: [], zeile: main.zeile }, []);
    } catch (e) {
      if (e && e.exit) {
        return;
      }
      throw e;
    }
  }

  // Momentaufnahme des Speichers für die Anzeige
  bild() {
    const bildRahmen = (r) => {
      const variablen = [];
      const vars = {};
      const zaehler = {};
      for (const b of r.bereiche) {
        for (const v of b) {
          zaehler[v.name] = (zaehler[v.name] || 0) + 1;
          const schluessel = zaehler[v.name] > 1 ? `${v.name}#${zaehler[v.name]}` : v.name;
          const typ = v.verweisAuf ? `${typText(v.typ)}&` : typText(v.typ);
          variablen.push({ name: schluessel, label: v.name, typ, param: v.param, verweis: v.verweisAuf, zeile: v.zeile });
          vars[schluessel] = kopiereAnzeige(v.wert, v.typ);
        }
      }
      const bildR = { name: r.name, titel: r.titel, variablen, vars };
      if (r.rueckgabe !== undefined && r.rueckgabe.t !== "void") {
        bildR.rueckgabe = anzeigeWert(r.rueckgabe);
      }
      return bildR;
    };
    const liste = this.rahmen.map(bildRahmen);
    if (this.global.bereiche[0].length) {
      liste.unshift(Object.assign(bildRahmen(this.global), { global: true }));
    }
    return liste;
  }
}

function kopiereAnzeige(w, typ) {
  if (Array.isArray(w)) {
    return w.map((x) => kopiereAnzeige(x, typ));
  }
  if (w === undefined) {
    return undefined;
  }
  return anzeigeWert(w);
}

// Anzahl der Speicherzellen eines Speicherbilds (für das Aufzeichnungs-Budget)
function bildZellen(bild) {
  let n = 0;
  const zaehle = (w) => {
    if (Array.isArray(w)) {
      w.forEach(zaehle);
    } else {
      n++;
    }
  };
  for (const r of bild) {
    for (const k of Object.keys(r.vars)) {
      zaehle(r.vars[k]);
    }
  }
  return n;
}

// -----------------------------------------------------------------------------
// 6. Ein Lauf mit Aufzeichnung (für Schritt vor / zurück)
// -----------------------------------------------------------------------------
const CPP_AUFZEICHNUNG_MAX = 3000; // so viele Schritte werden mit Speicherbild gespeichert
const CPP_SCHRITTE_MAX = 5000000; // danach gilt das Programm als Endlosschleife
const CPP_ZELLEN_MAX = 1500000; // so viele Speicherzellen werden insgesamt aufgezeichnet

class CppLauf {
  constructor(quelltext, eingabeText, optionen) {
    this.quelltext = quelltext;
    this.schritte = []; // {zeile, art, text, bild, konsole}
    this.anzahl = 0;
    this.fertig = false;
    this.fehler = null;
    this.hinweise = [];
    this.aufzeichnungMax = (optionen && optionen.aufzeichnungMax) || CPP_AUFZEICHNUNG_MAX;
    this.schritteMax = (optionen && optionen.schritteMax) || CPP_SCHRITTE_MAX;
    this.ohneBild = !!(optionen && optionen.ohneBild);
    this.interaktiv = !!(optionen && optionen.interaktiv);
    this.wartet = false;
    this.zellen = 0;
    this.gekuerzt = false; // Aufzeichnung vor dem Programmende abgebrochen
    try {
      this.prog = cppUebersetze(quelltext);
      this.hinweise = this.prog.hinweise;
    } catch (e) {
      this.fertig = true;
      this.fehler = e instanceof CppFehler ? e : new CppFehler(String((e && e.message) || e), 0, "syntax");
      return;
    }
    this.m = new CppMaschine(this.prog, eingabeText);
    this.m.interaktiv = this.interaktiv;
    this.gen = this.m.start();
  }

  // Stand der Konsole: Anzahl Abschnitte und Länge des letzten (sie wächst nur)
  konsoleStand() {
    const k = this.m.konsole;
    return { n: k.length, len: k.length ? k[k.length - 1].text.length : 0 };
  }
  // Konsole so, wie sie bei einem gespeicherten Stand aussah
  konsoleBei(stand) {
    const k = this.m.konsole.slice(0, stand.n).map((x) => ({ text: x.text, ein: x.ein }));
    if (k.length) {
      k[k.length - 1].text = k[k.length - 1].text.slice(0, stand.len);
    }
    return k;
  }

  merke(s) {
    if (this.ohneBild) {
      return;
    }
    if (this.schritte.length >= this.aufzeichnungMax || this.zellen > CPP_ZELLEN_MAX) {
      this.gekuerzt = true;
      return;
    }
    const bild = this.m.bild();
    this.zellen += bildZellen(bild) + 1;
    this.schritte.push({ zeile: s.zeile, art: s.art, text: s.text || "", ergebnis: s.ergebnis, vergleich: s.vergleich, bild, konsole: this.konsoleStand() });
  }

  // bis zu n Schritte ausführen; true, wenn fertig
  weiter(n) {
    if (this.fertig) {
      return true;
    }
    if (this.wartet) return false;
    try {
      for (let i = 0; i < n; i++) {
        const r = this.gen.next();
        if (r.done) {
          this.fertig = true;
          this.merke({ zeile: 0, art: "fertig", text: "Programm beendet" });
          return true;
        }
        this.anzahl++;
        this.merke(r.value);
        if (r.value.art === "warte") {
          this.wartet = true;
          return false;
        }
        if (this.anzahl > this.schritteMax) {
          throw new CppFehler(`Nach ${this.schritteMax.toLocaleString("de-DE")} Schritten noch nicht fertig – vermutlich eine Endlosschleife.`, r.value.zeile, "endlos");
        }
      }
    } catch (e) {
      this.fertig = true;
      this.fehler = e instanceof CppFehler ? e : new CppFehler(String((e && e.message) || e), 0);
      if (!(e instanceof CppFehler)) {
        console.error(e);
      }
      if (this.m && !this.ohneBild) {
        // letzter Stand mit Fehler
        const s = { zeile: this.fehler.zeile, art: "fehler", text: this.fehler.message };
        this.schritte.push({ zeile: s.zeile, art: "fehler", text: s.text, bild: this.m.bild(), konsole: this.konsoleStand() });
      }
      return true;
    }
    return false;
  }

  eingabeHinzufuegen(text) {
    const werte = String(text).trim().split(/\s+/).filter(Boolean);
    if (!this.wartet || !werte.length) return false;
    this.m.eingabe.push(...werte);
    this.wartet = false;
    return true;
  }

  // gesamte Programmausgabe (nur cout)
  ausgabe() {
    return this.m ? this.m.cout : "";
  }
  konsole() {
    return this.m ? this.m.konsole : [];
  }
}

if (typeof module !== "undefined") {
  module.exports = { CppFehler, cppLexer, cppUebersetze, CppMaschine, CppLauf, formatG, anzeigeWert, wandle };
}
