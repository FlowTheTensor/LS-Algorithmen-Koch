// =============================================================================
//  rezepte.js – die fünf Freigabestufen (Rezepte), Lücken, Testfälle, Prüfung
// =============================================================================
//  Jedes Rezept hat
//    luecken     Auswahlmöglichkeiten, die direkt im Struktogramm gewählt werden
//    bau(w)      baut das Programm aus der Auswahl w = {lueckenId: index}
//    testfaelle  Eingaben und Erwartung – ein Rezept funktioniert erst, wenn
//                ALLE Testfälle klappen (Funktionsprüfung)
//    spalten     Spalten der Variablentabelle (Schreibtischtest)
//    kueche()    Startzustand der Küche
//    pruefung()  erzeugt eine Schreibtischtest-Aufgabe für die Freigabeprüfung
// =============================================================================

const SERIE_ZIEL = 5;

// --- kleine Bausteine -----------------------------------------------------
function aktion(txt, cpp, scl, station, f) {
  return { t: "aktion", txt, cpp, scl, station, f };
}
// typ: C++-Datentyp beim Anlegen (neu), z. B. "int", "double", "bool", "string" – Standard "int"
function zuw(ziel, ausdruck, neu, typ) {
  return { t: "zuw", ziel, ausdruck: String(ausdruck), neu: !!neu, typ };
}
// typ: Datentyp der Eingabe, z. B. "int", "bool", "vector<string>"
function ein(ziel, quelle, f, typ) {
  return { t: "ein", ziel, quelle, f, typ };
}
function aus(ausdruck) {
  return { t: "aus", ausdruck };
}
function wenn(bed, ja, nein) {
  return { t: "wenn", bed, ja, nein: nein || [] };
}
function solange(bed, rumpf) {
  return { t: "solange", bed, rumpf };
}
function wiederhole(bed, rumpf) {
  return { t: "wiederhole", bed, rumpf };
}
// sw = Schrittweite, ganze Zahl von -3 bis +3 (nicht 0), Standard +1
function fuer(v, von, bis, rumpf, sw) {
  return { t: "fuer", var: v, von, bis, rumpf, sw: sw === undefined ? 1 : pruefeSchrittweite(sw) };
}
function jede(v, liste, rumpf, typ) {
  return { t: "jede", var: v, liste, rumpf, typ };
}
function aufruf(name, args, ziel, plus, neu, typ) {
  return { t: "aufruf", name, args, ziel, plus: !!plus, neu: !!neu, typ };
}
function rueckgabe(ausdruck) {
  return { t: "rueckgabe", ausdruck: String(ausdruck) };
}
function leer(id) {
  return { t: "leer", luecke: id };
}
// Knoten als Lücke markieren
function L(id, knoten) {
  knoten.luecke = id;
  return knoten;
}

function zufall(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function waehle(liste) {
  return liste[zufall(0, liste.length - 1)];
}

// Spalte der Variablentabelle für eine Variable
function varSpalte(name, lokal) {
  return {
    name: lokal ? `${name} (lokal)` : name,
    lokal: !!lokal,
    lies: (z) => {
      if (lokal) {
        const r = z.rahmen[z.rahmen.length - 1];
        if (r && r.refs && r.refs[name]) {
          return `→ ${adresseVon(z, r.refs[name])} (${r.refs[name]})`;
        }
        return r && Object.prototype.hasOwnProperty.call(r.vars, name) ? r.vars[name] : undefined;
      }
      return Object.prototype.hasOwnProperty.call(z.vars, name) ? z.vars[name] : undefined;
    },
  };
}

function kuecheLeer() {
  return {
    station: "start",
    herd: false,
    pfanneAufHerd: false,
    pfanne: "",
    ei: "",
    ofen: null,
    topf: null,
    teller: [],
    tafel: null,
    stapel: 0,
    heizt: false,
    alarm: false,
  };
}

function lv(z, name) {
  return leseVariable(z, name);
}

// =============================================================================
// Stufe 1 · Sequenz – Spiegelei
// =============================================================================
function schritteSpiegelei() {
  return [
    aktion("Pfanne auf den Herd stellen", "pfanneAufHerd();", '"Pfanne_auf_Herd"();', "herd", (z) => {
      z.k.pfanneAufHerd = true;
      z.k.pfanne = "leer";
    }),
    aktion("Herd einschalten", "herdEin();", '"Herd_ein"();', "herd", (z) => {
      z.k.herd = true;
    }),
    aktion("Öl in die Pfanne geben", "oelHinein();", '"Oel_hinein"();', "regal", (z) => {
      if (!z.k.pfanneAufHerd) {
        throw new KochFehler("Das Öl läuft über die Herdplatte – es steht noch gar keine Pfanne darauf!");
      }
      z.k.pfanne = z.k.pfanne === "Ei" ? "Ei + Öl" : "Öl";
    }),
    aktion("Ei aufschlagen und in die Pfanne geben", "eiHinein();", '"Ei_hinein"();', "regal", (z) => {
      if (!z.k.pfanneAufHerd) {
        throw new KochFehler("Platsch! Das Ei landet direkt auf der Herdplatte – erst die Pfanne hinstellen.");
      }
      if (z.k.pfanne !== "Öl") {
        throw new KochFehler("Ohne Öl klebt das Ei sofort in der Pfanne fest. Erst Öl, dann Ei!");
      }
      z.k.pfanne = "Öl + Ei";
      z.k.ei = "roh";
    }),
    aktion("3 Minuten braten", "braten(3);", '"Braten"(Minuten := 3);', "herd", (z) => {
      if (z.k.ei !== "roh") {
        throw new KochFehler("Der Koch brät 3 Minuten lang … eine Pfanne ohne Ei.");
      }
      if (!z.k.herd) {
        throw new KochFehler("3 Minuten gewartet – aber der Herd ist aus. Das Ei ist noch roh!");
      }
      z.k.ei = "gebraten";
      z.k.pfanne = "Spiegelei";
    }),
    aktion("Spiegelei auf den Teller legen", "aufTeller();", '"Auf_Teller"();', "teller", (z) => {
      if (z.k.ei !== "gebraten") {
        throw new KochFehler(z.k.ei === "roh" ? "Iiih, ein rohes Ei auf dem Teller!" : "Es gibt noch nichts, was auf den Teller könnte.");
      }
      z.k.teller.push("ei");
      z.k.pfanne = "leer";
      z.k.ei = "serviert";
    }),
  ];
}

const REZEPT_SEQUENZ = {
  id: "sequenz",
  name: "Sequenz",
  rang: "Küchenhilfe",
  titel: "Spiegelei braten",
  untertitel: "Stufe 1 · Sequenz: Anweisungen der Reihe nach",
  auftrag:
    "Ein Gast bestellt ein Spiegelei. Bringe die sechs Arbeitsschritte in eine Reihenfolge, die funktioniert. Klicke in jedes Feld des Struktogramms und wähle einen Schritt.",
  tipp: "Ein Programm wird Anweisung für Anweisung von oben nach unten ausgeführt. Manche Schritte hängen voneinander ab – andere dürfen getauscht werden.",
  luecken: [1, 2, 3, 4, 5, 6].map((n) => ({ id: "s" + n, label: `Schritt ${n}`, optionen: schritteSpiegelei().map((s) => s.txt) })),
  bau(w) {
    const haupt = [];
    for (let n = 1; n <= 6; n++) {
      const i = w["s" + n];
      haupt.push(i >= 0 ? L("s" + n, schritteSpiegelei()[i]) : leer("s" + n));
    }
    return { haupt };
  },
  kueche: () => kuecheLeer(),
  spalten: [
    { name: "Herd", lies: (z) => (z.k.herd ? "an" : "aus") },
    { name: "Pfanne", lies: (z) => (z.k.pfanneAufHerd ? z.k.pfanne : "im Schrank") },
    { name: "Ei", lies: (z) => z.k.ei || "im Karton" },
    { name: "Teller", lies: (z) => (z.k.teller.length ? "Spiegelei" : "leer") },
  ],
  testfaelle: [
    {
      name: "1 Spiegelei",
      eingabe: {},
      erwartet: (z) => {
        const doppelt = z.k.teller.length > 1;
        if (z.k.teller.length === 1 && !doppelt) {
          return { ok: true, text: "Ein perfektes Spiegelei liegt auf dem Teller." };
        }
        return { ok: false, text: "Auf dem Teller liegt kein Spiegelei." };
      },
    },
  ],
  pruefung() {
    const eier = zufall(2, 4);
    const mehl = waehle([100, 150, 200, 250]);
    const faktor = waehle([50, 100]);
    const haupt = [
      zuw("eier", eier, true),
      zuw("mehl", mehl, true),
      zuw("milch", `eier * ${faktor}`, true),
      zuw("mehl", "mehl + milch / 2"),
      zuw("eier", "eier + 1"),
    ];
    if (Math.random() < 0.5) {
      // Reihenfolge tauschen: eier wird schon vor milch erhöht
      haupt.splice(2, 3, zuw("eier", "eier + 1"), zuw("milch", `eier * ${faktor}`, true), zuw("mehl", "mehl + milch / 2"));
    }
    const frageVar = waehle(["mehl", "milch", "eier"]);
    return {
      prog: { haupt },
      eingabe: {},
      frageVar,
      frage: `Welchen Wert hat „${frageVar}“, wenn das Programm fertig ist?`,
      spalten: [varSpalte("eier"), varSpalte("mehl"), varSpalte("milch")],
    };
  },
};

// =============================================================================
// Stufe 2 · Verzweigung – Pizza-Ofen mit Temperatursensor
// =============================================================================
function aktionenOfen() {
  return [
    aktion("Pizza einschieben", "pizzaEinschieben();", '"Pizza_einschieben"();', "ofen", (z) => {
      z.k.ofen.pizza = true;
      z.k.heizt = false;
    }),
    aktion("weiter vorheizen", "vorheizen();", '"Vorheizen"();', "ofen", (z) => {
      z.k.heizt = true;
    }),
    aktion("Notaus: Ofen abschalten", "notaus();", '"Notaus"();', "ofen", (z) => {
      z.k.alarm = true;
      z.k.heizt = false;
    }),
  ];
}

const BEDINGUNGEN_OFEN = ["temperatur >= 220", "temperatur <= 220", "temperatur == 220"];

const REZEPT_VERZWEIGUNG = {
  id: "verzweigung",
  name: "Verzweigung",
  rang: "Beikoch",
  titel: "Pizza-Ofen mit Sensor",
  untertitel: "Stufe 2 · Verzweigung: wenn … dann … sonst",
  auftrag:
    "Der Temperatursensor im Ofen meldet seinen Wert an den Laborserver. Die Pizza darf erst ab 220 °C hinein, darunter wird weiter vorgeheizt. Über 300 °C greift der Notaus. Fülle die Lücken der inneren Verzweigung.",
  tipp: "Teste mit allen Testfällen – vor allem mit dem Grenzwert 220 °C. Genau an Grenzen passieren die meisten Fehler.",
  luecken: [
    { id: "bed", label: "Bedingung", optionen: BEDINGUNGEN_OFEN.map(schoen) },
    { id: "ja", label: "ja-Zweig", optionen: aktionenOfen().map((a) => a.txt) },
    { id: "nein", label: "nein-Zweig", optionen: aktionenOfen().map((a) => a.txt) },
  ],
  bau(w) {
    const innen = wenn(
      w.bed >= 0 ? BEDINGUNGEN_OFEN[w.bed] : null,
      [w.ja >= 0 ? L("ja", aktionenOfen()[w.ja]) : leer("ja")],
      [w.nein >= 0 ? L("nein", aktionenOfen()[w.nein]) : leer("nein")]
    );
    innen.luecke = "bed";
    return {
      haupt: [
        ein("temperatur", "Ofensensor", (z, t) => {
          z.k.ofen.temp = t;
        }, "int"),
        wenn("temperatur > 300", [aktionenOfen()[2]], [innen]),
      ],
    };
  },
  kueche: () => Object.assign(kuecheLeer(), { ofen: { temp: null, pizza: false } }),
  spalten: [
    varSpalte("temperatur"),
    { name: "Pizza", lies: (z) => (z.k.ofen.pizza ? "im Ofen" : "wartet") },
    { name: "Heizung", lies: (z) => (z.k.heizt ? "heizt" : "–") },
    { name: "Notaus", lies: (z) => (z.k.alarm ? "AUS!" : "–") },
  ],
  testfaelle: [180, 220, 250, 320].map((t) => ({
    name: `Sensor meldet ${t} °C`,
    eingabe: { temperatur: t },
    erwartet: (z) => {
      if (t > 300) {
        return z.k.alarm && !z.k.ofen.pizza ? { ok: true, text: "Notaus ausgelöst." } : { ok: false, text: "Über 300 °C muss der Notaus kommen!" };
      }
      if (t >= 220) {
        if (z.k.alarm) {
          return { ok: false, text: `Notaus bei ${t} °C? Der Ofen ist doch in Ordnung.` };
        }
        return z.k.ofen.pizza ? { ok: true, text: "Pizza ist im Ofen." } : { ok: false, text: `Bei ${t} °C müsste die Pizza hinein.` };
      }
      if (z.k.alarm) {
        return { ok: false, text: `Notaus bei ${t} °C? Der Ofen ist doch in Ordnung.` };
      }
      return !z.k.ofen.pizza && z.k.heizt
        ? { ok: true, text: "Richtig: weiter vorheizen." }
        : { ok: false, text: `Bei ${t} °C ist der Ofen zu kalt – die Pizza wird matschig.` };
    },
  })),
  pruefung() {
    const t1 = waehle([200, 210, 220, 230]);
    const t2 = waehle([160, 170, 180, 190]);
    const temp = waehle([t1, t2, t1 + zufall(1, 40), t2 + zufall(1, t1 - t2 - 1), t2 - zufall(1, 30)]);
    const zeiten = [zufall(8, 12), zufall(13, 17), zufall(20, 28)];
    const zusatz = waehle([3, 5]);
    const haupt = [
      ein("temperatur", "Ofensensor", null, "int"),
      zuw("backzeit", 0, true),
      wenn(`temperatur >= ${t1}`, [zuw("backzeit", zeiten[0])], [
        wenn(`temperatur >= ${t2}`, [zuw("backzeit", zeiten[1])], [zuw("backzeit", zeiten[2])]),
      ]),
      zuw("gesamt", `backzeit + ${zusatz}`, true),
    ];
    const frageVar = waehle(["backzeit", "gesamt"]);
    return {
      prog: { haupt },
      eingabe: { temperatur: temp },
      frageVar,
      frage: `Der Sensor meldet ${temp} °C. Welchen Wert hat „${frageVar}“ am Ende?`,
      spalten: [varSpalte("temperatur"), varSpalte("backzeit"), varSpalte("gesamt")],
    };
  },
};

// =============================================================================
// Stufe 3 · Zählschleife – Pfannkuchen
// =============================================================================
const VON_OPT = ["1", "0", "2"];
const BIS_OPT = ["anzahl", "anzahl - 1", "anzahl + 1"];
const ZAEHL_OPT = [zuw("teller", "teller + 1"), zuw("teller", "1")];

const REZEPT_ZAEHLSCHLEIFE = {
  id: "zaehlschleife",
  name: "Zählschleife",
  rang: "Jungkoch",
  titel: "Pfannkuchen für die Klasse",
  untertitel: "Stufe 3 · Zählschleife: Von Ganzzahl i = … bis …, SW = +1",
  auftrag:
    "Die Bestellung kommt über das Kassensystem: „anzahl“ Pfannkuchen. Die Schleife soll genau so oft laufen, wie Pfannkuchen bestellt sind, und am Ende soll „teller“ die richtige Zahl anzeigen.",
  tipp: "Zähle nach: Wie oft läuft „Von Ganzzahl i = 0 bis 3, SW = +1“? Mehrere Lösungen können richtig sein!",
  luecken: [
    { id: "von", label: "Startwert", optionen: VON_OPT.slice() },
    { id: "bis", label: "Endwert", optionen: BIS_OPT.map((v) => `bis ${v}`) },
    { id: "zaehl", label: "Zählen", optionen: ZAEHL_OPT.map((k) => knotenText(k)) },
  ],
  bau(w) {
    const schleife = fuer("i", w.von >= 0 ? VON_OPT[w.von] : null, w.bis >= 0 ? BIS_OPT[w.bis] : null, [
      aktion("Teig in die Pfanne geben", "teigHinein();", '"Teig_hinein"();', "regal", (z) => {
        z.k.herd = true;
        z.k.pfanneAufHerd = true;
        z.k.pfanne = "Teig";
      }),
      aktion("Pfannkuchen wenden und auf den Stapel", "wendenUndStapeln();", '"Wenden"();', "teller", (z) => {
        z.k.pfanne = "leer";
        z.k.stapel++;
      }),
      w.zaehl >= 0 ? L("zaehl", Object.assign({}, ZAEHL_OPT[w.zaehl])) : leer("zaehl"),
    ]);
    schleife.luecke = "von";
    schleife.luecke2 = "bis";
    return {
      haupt: [
        ein("anzahl", "Kassensystem", (z, n) => {
          z.k.tafel = { titel: "Bestellung", zeilen: [`${n} Pfannkuchen`] };
        }, "int"),
        zuw("teller", 0, true),
        schleife,
        aus("teller"),
      ],
    };
  },
  kueche: () => Object.assign(kuecheLeer(), { pfanneAufHerd: true, pfanne: "leer" }),
  spalten: [varSpalte("anzahl"), varSpalte("i"), varSpalte("teller"), { name: "Stapel", lies: (z) => z.k.stapel }],
  testfaelle: [3, 5, 1].map((n) => ({
    name: `${n} Pfannkuchen bestellt`,
    eingabe: { anzahl: n },
    erwartet: (z) => {
      const t = z.vars.teller;
      if (z.k.stapel !== n) {
        return { ok: false, text: `Es wurden ${z.k.stapel} statt ${n} Pfannkuchen gebacken.` };
      }
      if (t !== n) {
        return { ok: false, text: `Stapel stimmt, aber „teller“ zeigt ${t} statt ${n}.` };
      }
      return { ok: true, text: `${n} Pfannkuchen, Zähler stimmt.` };
    },
  })),
  pruefung() {
    const von = zufall(0, 2);
    const bis = zufall(von + 2, 6);
    const art = waehle(["konstant", "i"]);
    const k = zufall(2, 4);
    const rumpf = [art === "konstant" ? zuw("teller", `teller + ${k}`) : zuw("teller", "teller + i"), zuw("runden", "runden + 1")];
    const haupt = [zuw("teller", 0, true), zuw("runden", 0, true), fuer("i", String(von), String(bis), rumpf)];
    const frageVar = waehle(["teller", "runden"]);
    return {
      prog: { haupt },
      eingabe: {},
      frageVar,
      frage: `Welchen Wert hat „${frageVar}“, wenn die Schleife fertig ist?`,
      spalten: [varSpalte("i"), varSpalte("teller"), varSpalte("runden")],
    };
  },
};

// =============================================================================
// Stufe 4 · Arrays – zwei Aufgaben zum Umschalten
// =============================================================================
//  A) Essensausgabe: int plaetze[8], 1 = belegt, 0 = frei. Der Roboter geht die
//     Plätze ab und stellt bei jedem belegten Platz ein Tablett hin.
//  B) Ofen-Messwerte: int tempMesswerte[6] vom Ofensensor T1 (ein Wert pro
//     Minute). Gesucht ist der Höchstwert.
let ARRAY_VARIANTE = 0;

const GRENZE_PLATZ = ["7", "8", "6"];
const BED_PLATZ = ["plaetze[i] == 1", "plaetze[i] == 0", "i == 1"];
const ZAEHL_ESSEN = [zuw("essen", "essen + 1"), zuw("essen", "i"), zuw("essen", "1")];

const START_MAX = ["tempMesswerte[0]", "tempMesswerte[6]", "300"];
const BED_MAX = ["tempMesswerte[i] > hoechstwert", "tempMesswerte[i] < hoechstwert", "i > hoechstwert"];
const NEU_MAX = [zuw("hoechstwert", "tempMesswerte[i]"), zuw("hoechstwert", "i"), zuw("hoechstwert", "hoechstwert + 1")];

const TF_PLAETZE = [
  [1, 0, 1, 1, 0, 0, 1, 1],
  [0, 0, 0, 0, 0, 0, 0, 1],
  [1, 1, 1, 1, 1, 1, 1, 1],
].map((plaetze) => {
  const belegt = plaetze.filter((p) => p === 1).length;
  return {
    name: `${belegt} von 8 Plätzen belegt`,
    eingabe: { plaetze },
    erwartet: (z) => {
      const soll = plaetze.map((p, i) => (p === 1 ? i : -1)).filter((i) => i >= 0);
      const ist = z.k.tabletts.slice().sort((x, y) => x - y);
      const ohne = soll.find((i) => !ist.includes(i));
      if (ohne !== undefined) {
        return { ok: false, text: `Platz ${ohne} ist belegt, hat aber kein Tablett bekommen.` };
      }
      const zuviel = ist.find((i) => !soll.includes(i));
      if (zuviel !== undefined) {
        return { ok: false, text: `Platz ${zuviel} ist frei, hat aber ein Tablett bekommen.` };
      }
      if (z.vars.essen !== belegt) {
        return { ok: false, text: `Die Tabletts stimmen, aber essen zeigt ${z.vars.essen} statt ${belegt}.` };
      }
      return { ok: true, text: `${belegt} Essen an die richtigen Plätze ausgegeben.` };
    },
  };
});

const TF_MESSWERTE = [
  [180, 195, 210, 205, 230, 225],
  [240, 220, 210, 200, 190, 185],
  [150, 160, 170, 180, 190, 260],
].map((tempMesswerte) => {
  const max = Math.max(...tempMesswerte);
  const pos = tempMesswerte.indexOf(max);
  return {
    name: `Höchstwert ${pos === 0 ? "am Anfang" : pos === 5 ? "am Ende" : "in der Mitte"}`,
    eingabe: { tempMesswerte },
    erwartet: (z) =>
      z.vars.hoechstwert === max
        ? { ok: true, text: `Höchstwert ${max} °C gefunden (Minute ${pos}).` }
        : { ok: false, text: `hoechstwert ist ${z.vars.hoechstwert}, der höchste Messwert ist aber ${max} °C.` },
  };
});

const REZEPT_ARRAY = {
  id: "array",
  name: "Arrays",
  rang: "Koch",
  variantenTitel: "Aufgabe:",
  varianten: ["Essensausgabe", "Ofen-Messwerte"],
  get variante() {
    return ARRAY_VARIANTE;
  },
  set variante(v) {
    ARRAY_VARIANTE = v;
  },
  get titel() {
    return ARRAY_VARIANTE ? "Ofen-Messwerte auswerten" : "Essensausgabe";
  },
  get untertitel() {
    return "Stufe 4 · Arrays: Zählschleife über die Indizes 0 bis n − 1 mit Verzweigung";
  },
  get auftrag() {
    return ARRAY_VARIANTE
      ? "Der Ofensensor T1 hat sechs Minuten lang die Temperatur gemessen und die Werte im Array tempMesswerte[6] abgelegt (Index 0 = Minute 0). Der Roboter soll den höchsten Messwert finden und melden."
      : "An der Essensausgabe gibt es 8 Plätze. Die Platzsensoren melden im Array plaetze[8], wo jemand sitzt: 1 = belegt, 0 = frei. Der Roboter geht alle Plätze ab, stellt bei jedem belegten Platz ein Tablett hin und zählt die ausgegebenen Essen.";
  },
  get tipp() {
    return ARRAY_VARIANTE
      ? "Merke dir den bisher höchsten Wert. Womit fängst du an, bevor du den ersten Wert verglichen hast? Ein Array mit 6 Elementen hat die Indizes 0 bis 5."
      : "Ein Array mit 8 Elementen hat die Indizes 0 bis 7 – plaetze[8] gibt es nicht! plaetze[i] ist der Wert am Platz mit dem Index i.";
  },
  get luecken() {
    return ARRAY_VARIANTE
      ? [
          { id: "start", label: "Startwert", optionen: START_MAX.map((v) => `Ganzzahl hoechstwert ← ${v}`) },
          { id: "bed", label: "Bedingung", optionen: BED_MAX.map(schoen) },
          { id: "neu", label: "Merken", optionen: NEU_MAX.map((k) => knotenText(k)) },
        ]
      : [
          { id: "grenze", label: "Schleife", optionen: GRENZE_PLATZ.map((g) => `Von Ganzzahl i = 0 bis ${g}, SW = +1`) },
          { id: "bed", label: "Bedingung", optionen: BED_PLATZ.map(schoen) },
          { id: "zaehl", label: "Zählen", optionen: ZAEHL_ESSEN.map((k) => knotenText(k)) },
        ];
  },
  bau(w) {
    return ARRAY_VARIANTE ? this.bauMesswerte(w) : this.bauPlaetze(w);
  },
  bauPlaetze(w) {
    const verz = wenn(
      w.bed >= 0 ? BED_PLATZ[w.bed] : null,
      [
        aktion("Tablett an Platz i stellen", "tablettStellen(i);", '"Tablett_stellen"(Platz := #i);', "platz", (z) => {
          const i = lv(z, "i");
          if (z.k.tabletts.includes(i)) {
            throw new KochFehler(`An Platz ${i} steht schon ein Tablett.`);
          }
          z.k.tabletts.push(i);
        }),
        w.zaehl >= 0 ? L("zaehl", Object.assign({}, ZAEHL_ESSEN[w.zaehl])) : leer("zaehl"),
      ],
      []
    );
    verz.luecke = "bed";
    verz.station = "platz";
    const schleife = fuer("i", "0", w.grenze >= 0 ? GRENZE_PLATZ[w.grenze] : null, [verz]);
    schleife.luecke = "grenze";
    schleife.station = "platz";
    return {
      haupt: [
        ein("plaetze", "Platzsensoren", null, "int[8]"),
        zuw("essen", 0, true),
        schleife,
        aus("essen"),
      ],
    };
  },
  bauMesswerte(w) {
    const start = w.start >= 0 ? L("start", zuw("hoechstwert", START_MAX[w.start], true)) : leer("start");
    const verz = wenn(w.bed >= 0 ? BED_MAX[w.bed] : null, [w.neu >= 0 ? L("neu", Object.assign({}, NEU_MAX[w.neu])) : leer("neu")], []);
    verz.luecke = "bed";
    verz.station = "log";
    const schleife = fuer("i", "1", "5", [verz]);
    schleife.station = "log";
    return {
      haupt: [
        ein("tempMesswerte", "Ofensensor T1", (z, liste) => {
          z.k.ofen.temp = liste[liste.length - 1];
        }, "int[6]"),
        Object.assign(start, { station: "log" }),
        schleife,
        aus("hoechstwert"),
      ],
    };
  },
  kueche: () =>
    ARRAY_VARIANTE
      ? Object.assign(kuecheLeer(), { messlog: true, ofen: { temp: null, pizza: false } })
      : Object.assign(kuecheLeer(), { plaetzeModus: true, tabletts: [] }),
  get spalten() {
    return ARRAY_VARIANTE
      ? [varSpalte("i"), varSpalte("hoechstwert")]
      : [varSpalte("i"), varSpalte("essen"), { name: "Tabletts", lies: (z) => z.k.tabletts.length }];
  },
  get testfaelle() {
    return ARRAY_VARIANTE ? TF_MESSWERTE : TF_PLAETZE;
  },
  pruefung() {
    const n = zufall(4, 6);
    const werteListe = [];
    for (let i = 0; i < n; i++) {
      werteListe.push(zufall(1, 9));
    }
    const g = zufall(3, 6);
    const haupt = [
      ein("messwerte", "Sensor", null, `int[${n}]`),
      zuw("summe", 0, true),
      zuw("gross", 0, true),
      fuer("i", "0", String(n - 1), [zuw("summe", "summe + messwerte[i]"), wenn(`messwerte[i] > ${g}`, [zuw("gross", "gross + 1")], [])]),
    ];
    const frageVar = waehle(["summe", "gross"]);
    return {
      prog: { haupt },
      eingabe: { messwerte: werteListe },
      frageVar,
      frage: `Der Sensor liefert messwerte = {${werteListe.join(", ")}}. Welchen Wert hat „${frageVar}“ am Ende?`,
      spalten: [varSpalte("i"), varSpalte("summe"), varSpalte("gross")],
    };
  },
};

// =============================================================================
// Stufe 5 · Funktionen – großer Roboter (Hauptprogramm) und kleiner Roboter (Funktion)
// =============================================================================
//  Der große Roboter hat die Pizza und den Ofen. Dem kleinen Roboter gibt er nur
//  einen Zettel mit einer Zahl (Wertübergabe). Der kleine Roboter rechnet auf
//  seinem Notizblock (lokale Variablen) die Backzeit aus und reicht einen
//  Zettel mit dem Ergebnis zurück (Rückgabewert). Danach wirft er den Block weg.
//  Umschalter Referenzübergabe: gemeinsamer Zettel mit Speicheradressen in der
//  Mitte; der große sagt dem kleinen nur die Adressen, beide lesen und
//  schreiben dort (void-Funktion mit int& belag, int& minuten).
const BED_KAESE = ["belag == 2", "belag == 1", "auswahl == 2"];
const RUF_OPT = [
  { ziel: "backzeit", args: ["auswahl"] },
  { ziel: null, args: ["auswahl"] },
  { ziel: "backzeit", args: ["belag"] },
];
const WARTE_OPT = ["backzeit", "minuten", "10"];

function warteAktion(arg) {
  return aktion(`warten(${arg})`, `warten(${arg});`, `"Warten"(Minuten := ${sclAusdruck(arg)});`, "ofen", (z) => {
    let n;
    try {
      n = werte(arg, z);
    } catch (e) {
      if (arg === "minuten") {
        throw new KochFehler(
          UEBERGABE_REF
            ? "Der große Roboter kennt „minuten“ nicht – so nennt nur der kleine Roboter die Zeile backzeit auf dem gemeinsamen Zettel. Der große heißt sie backzeit."
            : "Der große Roboter kennt „minuten“ nicht – die Variable stand nur auf dem Zettel des kleinen Roboters (Funktion) und ist nach return weggeworfen. Zurück kommt nur der Zettel mit dem Rückgabewert, gespeichert in backzeit."
        );
      }
      throw e;
    }
    if (!z.k.ofen.pizza) {
      throw new KochFehler("Der Roboter wartet – aber im Ofen ist gar keine Pizza.");
    }
    z.k.ofen.gewartet = n;
  });
}

// Umschalter in Stufe 5: Wertübergabe (call by value) oder Referenzübergabe (call by reference)
let UEBERGABE_REF = false;
const RUF_OPT_REF = [
  { ziel: null, args: ["auswahl", "backzeit"] },
  { ziel: null, args: ["backzeit", "auswahl"] },
  { ziel: null, args: ["belag", "minuten"] },
];

const REZEPT_FUNKTION = {
  id: "funktion",
  name: "Funktionen",
  rang: "Küchenchef",
  titel: "Großer und kleiner Roboter",
  variantenTitel: "Übergabe an die Funktion:",
  varianten: ["call by value", "call by reference"],
  get variante() {
    return UEBERGABE_REF ? 1 : 0;
  },
  set variante(v) {
    UEBERGABE_REF = v === 1;
  },
  get untertitel() {
    return UEBERGABE_REF
      ? "Stufe 5 · Funktionen: Referenzübergabe (call by reference), Verzweigung in der Funktion"
      : "Stufe 5 · Funktionen: Wertübergabe (call by value), Verzweigung in der Funktion, Rückgabewert";
  },
  get auftrag() {
    return UEBERGABE_REF
      ? "Der große Roboter fragt den Gast (1 = normal, 2 = extra Käse) und schiebt die Pizza ein. Die Backzeit rechnet der kleine Roboter aus: 10 Minuten, bei extra Käse 1 mehr. Beide arbeiten auf dem gemeinsamen Zettel in der Mitte."
      : "Der große Roboter fragt den Gast (1 = normal, 2 = extra Käse) und schiebt die Pizza ein. Die Backzeit rechnet der kleine Roboter aus: 10 Minuten, bei extra Käse 1 mehr. Der große wartet genau so lange.";
  },
  get tipp() {
    return UEBERGABE_REF
      ? "Der große sagt dem kleinen nur die Adressen auf dem gemeinsamen Zettel. belag und minuten sind andere Namen für auswahl und backzeit – keine Kopie, kein return."
      : "Jeder Roboter hat seinen eigenen Zettel: Der kleine bekommt nur eine Kopie der Zahl und sagt die Backzeit mit return zurück.";
  },
  get luecken() {
    const opt = UEBERGABE_REF ? RUF_OPT_REF : RUF_OPT;
    return [
      { id: "bed", label: "Bedingung", optionen: BED_KAESE },
      { id: "ruf", label: "Aufruf", optionen: opt.map((r) => aufrufText({ name: "backzeitBerechnen", args: r.args, ziel: r.ziel }, PFEIL)) },
      { id: "warten", label: "Warten", optionen: WARTE_OPT.map((a) => `warten(${a})`) },
    ];
  },
  bau(w) {
    const ref = UEBERGABE_REF;
    const pruefe = wenn(w.bed >= 0 ? BED_KAESE[w.bed] : null, [zuw("minuten", "minuten + 1")], []);
    pruefe.luecke = "bed";
    const rumpf = ref ? [zuw("minuten", 10), pruefe] : [zuw("minuten", 10, true), pruefe, rueckgabe("minuten")];
    let ruf;
    if (w.ruf >= 0) {
      const r = (ref ? RUF_OPT_REF : RUF_OPT)[w.ruf];
      ruf = aufruf("backzeitBerechnen", r.args, r.ziel, false, false, "int");
    } else {
      ruf = leer("ruf");
    }
    ruf.luecke = "ruf";
    ruf.station = ref ? "helferRef" : "helfer";
    const warte = w.warten >= 0 ? L("warten", warteAktion(WARTE_OPT[w.warten])) : leer("warten");
    const params = ref
      ? [{ name: "belag", typ: "int", ref: true }, { name: "minuten", typ: "int", ref: true }]
      : [{ name: "belag", typ: "int" }];
    const st = ref ? "zettel" : "teller";
    return {
      funktionen: [{ name: "backzeitBerechnen", typ: ref ? "void" : "int", params, rumpf }],
      haupt: [
        Object.assign(zuw("backzeit", 0, true), ref ? { station: "zettel" } : {}),
        Object.assign(aus('"1 = normal / 2 = mit extra Käse"'), { station: "teller" }),
        Object.assign(
          ein("auswahl", "Gast", (z, t) => {
            z.k.ofen.extra = t === 2;
          }, "int"),
          { station: st }
        ),
        aktion("Pizza in den Ofen (250 °C)", "pizzaEinschieben();", '"Pizza_einschieben"();', "ofen", (z) => {
          z.k.ofen.pizza = true;
          z.k.ofen.temp = 250;
          z.k.heizt = true;
        }),
        ruf,
        warte,
        aktion("Pizza herausholen", "pizzaHerausholen();", '"Pizza_herausholen"();', "teller", (z) => {
          if (!z.k.ofen.pizza) {
            throw new KochFehler("Im Ofen ist keine Pizza.");
          }
          z.k.ofen.pizza = false;
          z.k.heizt = false;
          z.k.teller.push(z.k.ofen.extra ? "pizzaExtra" : "pizza");
        }),
      ],
    };
  },
  kueche: () =>
    Object.assign(kuecheLeer(), {
      ofen: { temp: null, pizza: false, gewartet: null, extra: false },
      helfer: { zettel: null, gespeichert: false, ref: UEBERGABE_REF },
    }),
  spalten: [
    varSpalte("auswahl"),
    varSpalte("backzeit"),
    varSpalte("belag", true),
    varSpalte("minuten", true),
    { name: "Ofen", lies: (z) => (z.k.ofen.pizza ? "Pizza" : z.k.teller.length ? "fertig" : "–") },
  ],
  testfaelle: [1, 2].map((a) => ({
    name: a === 2 ? "Gast wählt 2 (extra Käse)" : "Gast wählt 1 (normal)",
    eingabe: { auswahl: a },
    erwartet: (z) => {
      const soll = a === 2 ? 11 : 10;
      const o = z.k.ofen;
      if (o.gewartet === 0) {
        return {
          ok: false,
          text: z.k.helfer.ref
            ? "Der große Roboter hat 0 Minuten gewartet – backzeit wurde nie überschrieben. Stimmt die Reihenfolge der Adressen beim Aufruf?"
            : "Der große Roboter hat 0 Minuten gewartet – die Pizza ist roh. Der Zettel mit dem Rückgabewert ist auf den Boden gefallen (nicht gespeichert).",
        };
      }
      if (o.gewartet !== soll) {
        return {
          ok: false,
          text: o.gewartet < soll ? `Nur ${o.gewartet} statt ${soll} Minuten gewartet – der extra Käse ist noch nicht zerlaufen.` : `${o.gewartet} statt ${soll} Minuten – die Pizza ist zu dunkel. Prüfe die Bedingung beim kleinen Roboter.`,
        };
      }
      return { ok: true, text: `Pizza ${a === 2 ? "mit extra Käse" : "normal"}, ${soll} Minuten gebacken.` };
    },
  })),
  // Prüfungsaufgaben: ebenfalls genau ein Funktionsaufruf
  pruefung() {
    if (Math.random() < 0.5) {
      const m = zufall(2, 4);
      const p = zufall(1, 3);
      const n = zufall(1, 5);
      const f = { name: "rechne", typ: "int", params: [{ name: "x", typ: "int" }], rumpf: [zuw("y", `x * ${m}`, true), rueckgabe(`y + ${p}`)] };
      const haupt = [zuw("a", n, true), aufruf("rechne", ["a"], "b", false, true)];
      return {
        prog: { funktionen: [f], haupt },
        eingabe: {},
        frageVar: "b",
        frage: "Welchen Wert hat „b“ am Ende des Hauptprogramms?",
        spalten: [varSpalte("a"), varSpalte("b"), varSpalte("x", true), varSpalte("y", true)],
      };
    }
    const grenze = zufall(3, 6);
    const rabatt = zufall(1, 3);
    const st = zufall(2, 4);
    const f = {
      name: "preis",
      typ: "int",
      params: [{ name: "menge", typ: "int" }],
      rumpf: [zuw("p", `menge * ${st}`, true), wenn(`menge > ${grenze}`, [zuw("p", `p - ${rabatt}`)], []), rueckgabe("p")],
    };
    const a = zufall(1, 8);
    const haupt = [zuw("anzahl", a, true), aufruf("preis", ["anzahl"], "summe", false, true)];
    return {
      prog: { funktionen: [f], haupt },
      eingabe: {},
      frageVar: "summe",
      frage: "Welchen Wert hat „summe“ am Ende des Hauptprogramms?",
      spalten: [varSpalte("anzahl"), varSpalte("summe"), varSpalte("menge", true), varSpalte("p", true)],
    };
  },
};

const REZEPTE = [REZEPT_SEQUENZ, REZEPT_VERZWEIGUNG, REZEPT_ZAEHLSCHLEIFE, REZEPT_ARRAY, REZEPT_FUNKTION];

// Prüfungsaufgabe erzeugen und die richtige Antwort ausrechnen
function neuePruefung(stufe) {
  for (let versuch = 0; versuch < 20; versuch++) {
    const a = REZEPTE[stufe].pruefung();
    const z = neuerZustand(a.eingabe, kuecheLeer());
    try {
      fuehreKomplett(a.prog, z);
      a.antwort = z.vars[a.frageVar];
      if (typeof a.antwort === "number") {
        return a;
      }
    } catch (e) {
      // diese Zufallsaufgabe ist ungeeignet – neue würfeln
    }
  }
  throw new Error("Keine Prüfungsaufgabe gefunden");
}

if (typeof module !== "undefined") {
  module.exports = { REZEPTE, SERIE_ZIEL, neuePruefung, kuecheLeer };
}
