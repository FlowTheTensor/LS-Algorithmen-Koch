// =============================================================================
//  rezepte.js – die sechs Freigabestufen (Rezepte), Lücken, Testfälle, Prüfung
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
// Stufe 4 · Listen – Bestellungen abarbeiten
// =============================================================================
const BED_BESTELLUNG = ['b == "veggie"', 'b != "veggie"', "veggie == 0"];
const ZAEHL_VEGGIE = [zuw("veggie", "veggie + 1"), zuw("veggie", "1")];

const REZEPT_LISTE = {
  id: "liste",
  name: "Listen",
  rang: "Koch",
  titel: "Bestellungen vom Kassensystem",
  untertitel: "Stufe 4 · Schleife über eine Liste (Array) mit Verzweigung",
  auftrag:
    "Das Kassensystem schickt eine Liste von Bestellungen, z. B. [\"veggie\", \"rind\", \"veggie\"]. Für jede Bestellung soll der richtige Burger gebraten und mitgezählt werden – egal, wie lang die Liste ist.",
  tipp: "Eine Liste kann 2, 3 oder 5 Einträge haben. Eine Schleife mit festen Grenzen passt nur zu einer Länge.",
  luecken: [
    { id: "schleife", label: "Schleife", optionen: ["für jede Zeichenkette b in bestellungen", "Von Ganzzahl k = 0 bis 2, SW = +1"] },
    { id: "bed", label: "Bedingung", optionen: BED_BESTELLUNG.map(schoen) },
    { id: "zaehl", label: "Zählen", optionen: ZAEHL_VEGGIE.map((k) => knotenText(k)) },
  ],
  bau(w) {
    const verzweigung = wenn(
      w.bed >= 0 ? BED_BESTELLUNG[w.bed] : null,
      [
        aktion("Gemüse-Burger braten", "brateVeggie();", '"Brate_Veggie"();', "herd", (z) => {
          z.k.teller.push("veggie");
        }),
        w.zaehl >= 0 ? L("zaehl", Object.assign({}, ZAEHL_VEGGIE[w.zaehl])) : leer("zaehl"),
      ],
      [
        aktion("Rindfleisch-Burger braten", "brateRind();", '"Brate_Rind"();', "herd", (z) => {
          z.k.teller.push("rind");
        }),
        zuw("rind", "rind + 1"),
      ]
    );
    verzweigung.luecke = "bed";
    let schleife;
    if (w.schleife === 1) {
      schleife = fuer("k", "0", "2", [zuw("b", "bestellungen[k]", true, "string"), verzweigung]);
    } else if (w.schleife === 0) {
      schleife = jede("b", "bestellungen", [verzweigung]);
    } else {
      schleife = jede("b", "???", [verzweigung]);
      schleife.offen = true;
    }
    schleife.luecke = "schleife";
    return {
      haupt: [
        ein("bestellungen", "Kassensystem", (z, liste) => {
          z.k.tafel = { titel: "Bons", zeilen: liste.map((b, i) => `${i + 1}. ${b}`) };
        }, "vector<string>"),
        zuw("veggie", 0, true),
        zuw("rind", 0, true),
        schleife,
        aus("veggie, rind"),
      ],
    };
  },
  kueche: () => Object.assign(kuecheLeer(), { pfanneAufHerd: true, pfanne: "leer", herd: true }),
  spalten: [varSpalte("b"), varSpalte("veggie"), varSpalte("rind"), { name: "Burger", lies: (z) => z.k.teller.length }],
  testfaelle: [
    ["veggie", "rind", "veggie"],
    ["rind", "rind", "veggie", "veggie", "veggie"],
    ["veggie", "rind"],
  ].map((liste) => ({
    name: `${liste.length} Bons`,
    eingabe: { bestellungen: liste },
    erwartet: (z) => {
      const v = liste.filter((b) => b === "veggie").length;
      const r = liste.length - v;
      const gebratenV = z.k.teller.filter((b) => b === "veggie").length;
      const gebratenR = z.k.teller.length - gebratenV;
      if (gebratenV !== v || gebratenR !== r) {
        return { ok: false, text: `Gebraten: ${gebratenV} Veggie / ${gebratenR} Rind, bestellt: ${v} / ${r}.` };
      }
      if (z.vars.veggie !== v || z.vars.rind !== r) {
        return { ok: false, text: `Burger stimmen, aber die Zähler zeigen ${z.vars.veggie} / ${z.vars.rind}.` };
      }
      return { ok: true, text: `${v} Veggie, ${r} Rind – alles richtig.` };
    },
  })),
  pruefung() {
    const n = zufall(3, 5);
    const mengen = [];
    for (let i = 0; i < n; i++) {
      mengen.push(zufall(1, 9));
    }
    const g = zufall(3, 6);
    const haupt = [
      ein("mengen", "Kassensystem", null, "vector<int>"),
      zuw("summe", 0, true),
      zuw("gross", 0, true),
      jede("m", "mengen", [zuw("summe", "summe + m"), wenn(`m > ${g}`, [zuw("gross", "gross + 1")], [])], "int"),
    ];
    const frageVar = waehle(["summe", "gross"]);
    return {
      prog: { haupt },
      eingabe: { mengen },
      frageVar,
      frage: `Das Kassensystem schickt mengen = [${mengen.join(", ")}]. Welchen Wert hat „${frageVar}“ am Ende?`,
      spalten: [varSpalte("m"), varSpalte("summe"), varSpalte("gross")],
    };
  },
};

// =============================================================================
// Stufe 5 · Funktionen – Roboter (Hauptprogramm) und Pizzaofen (Funktion)
// =============================================================================
//  Der Roboter fragt den Gast, schiebt die Pizza ein und ruft den Ofen auf.
//  Der Ofen (Funktion) entscheidet mit einer Verzweigung, ob er für extra Käse
//  den Grill zuschaltet und länger backt, und gibt die Backzeit an den Roboter
//  zurück. Der Roboter wartet genau so lange und holt die Pizza heraus.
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
        throw new KochFehler("Der Roboter kennt „minuten“ nicht – die Variable gehört dem Ofen (Funktion) und ist nach return verschwunden. Zurück kommt nur der Rückgabewert, gespeichert in backzeit.");
      }
      throw e;
    }
    if (!z.k.ofen.pizza) {
      throw new KochFehler("Der Roboter wartet – aber im Ofen ist gar keine Pizza.");
    }
    z.k.ofen.gewartet = n;
  });
}

const REZEPT_FUNKTION = {
  id: "funktion",
  name: "Funktionen",
  rang: "Küchenchef",
  titel: "Roboter und Pizzaofen",
  untertitel: "Stufe 5 · Funktionen: Parameter, Verzweigung in der Funktion, Rückgabewert",
  auftrag:
    "Der Roboter (Hauptprogramm) fragt den Gast: 1 = normal, 2 = mit extra Käse. Er schiebt die Pizza ein und ruft den Ofen pizzaBacken(auswahl) auf. Der Ofen (Funktion) schaltet bei extra Käse den Grill zu und backt 3 Minuten länger. Er gibt die Backzeit an den Roboter zurück – der wartet genau so lange und holt die Pizza heraus.",
  tipp: "auswahl gehört dem Roboter, belag und minuten gehören dem Ofen. Beim Aufruf wird auswahl nach belag kopiert, mit return kommt minuten als Rückgabewert zurück und landet in backzeit. Schau in der Variablentabelle, wann welche Variable existiert!",
  luecken: [
    { id: "bed", label: "Bedingung", optionen: BED_KAESE },
    { id: "ruf", label: "Aufruf", optionen: RUF_OPT.map((r) => aufrufText({ name: "pizzaBacken", args: r.args, ziel: r.ziel }, PFEIL)) },
    { id: "warten", label: "Warten", optionen: WARTE_OPT.map((a) => `warten(${a})`) },
  ],
  bau(w) {
    const pruefe = wenn(
      w.bed >= 0 ? BED_KAESE[w.bed] : null,
      [
        aktion("Grill zuschalten", "grillAn();", '"Grill_an"();', null, (z) => {
          z.k.ofen.grill = true;
        }),
        zuw("minuten", "minuten + 3"),
      ],
      []
    );
    pruefe.luecke = "bed";
    const rumpf = [
      zuw("minuten", 10, true),
      aktion("Ofen auf 250 °C heizen", "heizen(250);", '"Heizen"(Grad := 250);', null, (z) => {
        z.k.ofen.temp = 250;
        z.k.heizt = true;
      }),
      pruefe,
      rueckgabe("minuten"),
    ];
    let ruf;
    if (w.ruf >= 0) {
      const r = RUF_OPT[w.ruf];
      ruf = aufruf("pizzaBacken", r.args, r.ziel, false, false, "int");
    } else {
      ruf = leer("ruf");
    }
    ruf.luecke = "ruf";
    const warte = w.warten >= 0 ? L("warten", warteAktion(WARTE_OPT[w.warten])) : leer("warten");
    return {
      funktionen: [{ name: "pizzaBacken", typ: "int", params: [{ name: "belag", typ: "int" }], rumpf }],
      haupt: [
        zuw("backzeit", 0, true),
        aus('"1 = normal / 2 = mit extra Käse"'),
        ein("auswahl", "Gast", (z, t) => {
          z.k.ofen.extra = t === 2;
        }, "int"),
        aktion("Pizza einschieben", "pizzaEinschieben();", '"Pizza_einschieben"();', "ofen", (z) => {
          z.k.ofen.pizza = true;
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
  kueche: () => Object.assign(kuecheLeer(), { ofen: { temp: null, pizza: false, grill: false, gewartet: null, extra: false } }),
  spalten: [
    varSpalte("auswahl"),
    varSpalte("backzeit"),
    varSpalte("belag", true),
    varSpalte("minuten", true),
    { name: "Ofen", lies: (z) => (z.k.ofen.pizza ? (z.k.ofen.grill ? "Pizza + Grill" : "Pizza") : z.k.teller.length ? "fertig" : "–") },
  ],
  testfaelle: [1, 2].map((a) => ({
    name: a === 2 ? "Gast wählt 2 (extra Käse)" : "Gast wählt 1 (normal)",
    eingabe: { auswahl: a },
    erwartet: (z) => {
      const soll = a === 2 ? 13 : 10;
      const o = z.k.ofen;
      if (a === 1 && o.grill) {
        return { ok: false, text: "Der Gast wollte keinen extra Käse, aber der Ofen hat den Grill zugeschaltet – prüfe die Bedingung." };
      }
      if (a === 2 && !o.grill) {
        return { ok: false, text: "Extra Käse bestellt, aber der Grill blieb aus – der Käse zerläuft nicht." };
      }
      if (o.gewartet === 0) {
        return { ok: false, text: "Der Roboter hat 0 Minuten gewartet – die Pizza ist roh. Der Rückgabewert des Ofens ging verloren." };
      }
      if (o.gewartet !== soll) {
        return {
          ok: false,
          text: o.gewartet < soll ? `Nur ${o.gewartet} statt ${soll} Minuten gewartet – der Käse ist noch nicht zerlaufen.` : `${o.gewartet} statt ${soll} Minuten – die Pizza ist verbrannt.`,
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

const REZEPTE = [REZEPT_SEQUENZ, REZEPT_VERZWEIGUNG, REZEPT_ZAEHLSCHLEIFE, REZEPT_LISTE, REZEPT_FUNKTION];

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
