// =============================================================================
//  labor-aufgaben.js – Aufgaben zur for-Schleife für das Code-Labor
// =============================================================================
//  Aus dem Skript „Einführung in C++“ (ITec, Jakob-Preh-Schule), S. 31 und 32.
//  Jede Aufgabe:
//    id, seite, titel, text   Aufgabenstellung
//    eingabe                  Vorschlag für das Feld „Eingabe (cin)“
//    tests                    automatische Prüfung: [{name, eingabe, pruefe(ausgabe)}]
//                             pruefe bekommt nur die cout-Ausgabe (ohne die
//                             eingetippten Werte) und liefert {ok, text}
//  Ohne tests gibt es nur den Probelauf (z. B. beim Getränkeautomaten).
// =============================================================================

const LABOR_VORLAGE = `#include <iostream>
using namespace std;

int main()
{
    // Variablen deklarieren (alle zu Beginn!)


    // Anweisungen


    return 0;
}
`;

// --- Hilfen für die Prüfung ---------------------------------------------------
function zahlenAus(text) {
  return (String(text).match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi) || []).map(Number);
}

// Kommen die Zahlen in dieser Reihenfolge vor (dazwischen darf anderes stehen)?
function enthaeltFolge(ausgabe, folge) {
  const z = zahlenAus(ausgabe);
  let k = 0;
  for (const x of z) {
    if (k < folge.length && x === folge[k]) {
      k++;
    }
  }
  return k;
}

function pruefeFolge(folge, ohne, beschreibung) {
  return (aus) => {
    const k = enthaeltFolge(aus, folge);
    if (k < folge.length) {
      return {
        ok: false,
        text: k === 0 ? `Erwartet: ${beschreibung}. In der Ausgabe fehlt schon ${folge[0]}.` : `Erwartet: ${beschreibung}. Bis ${folge[k - 1]} stimmt es, dann fehlt ${folge[k]}.`,
      };
    }
    const zuviel = (ohne || []).filter((x) => zahlenAus(aus).includes(x));
    if (zuviel.length) {
      return { ok: false, text: `In der Ausgabe steht ${zuviel.slice(0, 3).join(", ")} – das gehört nicht dazu.` };
    }
    return { ok: true, text: `${beschreibung} – stimmt.` };
  };
}

function pruefeZahl(soll, text) {
  return (aus) => {
    const z = zahlenAus(aus);
    if (z.includes(soll)) {
      return { ok: true, text: `${text || "Ergebnis"} ${soll} – stimmt.` };
    }
    return { ok: false, text: `Erwartet wird ${soll}${z.length ? `, die letzte Zahl der Ausgabe ist ${z[z.length - 1]}` : ", die Ausgabe enthält keine Zahl"}.` };
  };
}

function bereich(von, bis, schritt) {
  const out = [];
  for (let i = von; i <= bis; i += schritt) {
    out.push(i);
  }
  return out;
}

const FIBO = [1, 1];
while (FIBO.length < 21) {
  FIBO.push(FIBO[FIBO.length - 1] + FIBO[FIBO.length - 2]);
}

const RUNDEN = "Wird vor der Umwandlung in int gerundet? Im Speicher ergibt z. B. 4.10 * 100 nur 409.99999…";

// --- Aufgaben -----------------------------------------------------------------
const LABOR_AUFGABEN = [
  {
    id: "frei",
    seite: "",
    titel: "Eigenes Programm",
    text: "Hier kannst du ein beliebiges C++-Programm eingeben und Schritt für Schritt verfolgen.",
    eingabe: "",
    tests: [],
  },
  {
    id: "s31-gerade",
    seite: "S. 31",
    titel: "Gerade Zahlen bis 10000",
    text: "Schreiben Sie ein Programm, das alle geraden Zahlen von 1 bis 10000 ausgibt.",
    eingabe: "",
    tipp: "Zwei Wege: jede Zahl mit % 2 prüfen – oder die for-Schleife gleich in 2er-Schritten zählen lassen. Welcher braucht weniger Schritte?",
    tests: [{ name: "2, 4, 6 … 10000", eingabe: "", pruefe: pruefeFolge(bereich(2, 10000, 2), [1, 3, 9999], "alle geraden Zahlen von 2 bis 10000") }],
  },
  {
    id: "s31-fuenf",
    seite: "S. 31",
    titel: "Durch 5 teilbare Zahlen",
    text: "Schreiben Sie ein Programm, das alle ganzzahlig durch 5 teilbaren Zahlen von 1 bis 10000 ausgibt.",
    eingabe: "",
    tipp: "Zwei Wege: jede Zahl mit % prüfen – oder gleich in 5er-Schritten zählen. Welcher braucht weniger Schritte?",
    tests: [{ name: "5, 10, 15 … 10000", eingabe: "", pruefe: pruefeFolge(bereich(5, 10000, 5), [1, 2, 3, 4, 6, 9999], "alle durch 5 teilbaren Zahlen bis 10000") }],
  },
  {
    id: "s31-zehncent",
    seite: "S. 31 (optional)",
    titel: "Geldsumme in 10-Cent-Stücken",
    text: "Schreiben Sie ein Programm, das eine eingegebene Geldsumme in 10-Cent-Stücken ausgibt. Z. B. 1.13 → 0.1, 0.1, … (11 Stück, der Rest wird einbehalten). Verwenden Sie hierzu den Integer-Datentyp (also die Eingabe mal 100).",
    eingabe: "1.13",
    hinweis:
      "Achtung: 1.13 wird als double (IEEE 754) nur ungefähr gespeichert: 1.12999999999999989… · 100 = 112.999…, und int schneidet auf 112 ab. Deshalb vorher runden: cent = round(betrag * 100);  (#include <cmath>)",
    ieee: 1.13,
    tests: [
      { name: "1.13 → 11 Stück", eingabe: "1.13", pruefe: pruefeAnzahl("0.1", 11, RUNDEN) },
      { name: "4.10 → 41 Stück", eingabe: "4.10", pruefe: pruefeAnzahl("0.1", 41, RUNDEN) },
      { name: "2.30 → 23 Stück", eingabe: "2.30", pruefe: pruefeAnzahl("0.1", 23, RUNDEN) },
      { name: "0.5 → 5 Stück", eingabe: "0.5", pruefe: pruefeAnzahl("0.1", 5) },
      { name: "0.09 → 0 Stück", eingabe: "0.09", pruefe: pruefeAnzahl("0.1", 0) },
    ],
  },
  {
    id: "s31-wechselgeld",
    seite: "S. 31 (optional)",
    titel: "Wechselgeld in möglichst wenig Stücken",
    text: "Ergänzen Sie das Programm so, dass es eine eingegebene Geldsumme (in Cent) in möglichst wenig Einzelstücken zurückgibt. Z. B. 53 → 50 + 2 + 1",
    eingabe: "53",
    tipp: "Für jeden Münzwert eine for-Schleife, die so lange ausgibt und abzieht, wie der Betrag reicht – z. B. for (; betrag >= 50; betrag = betrag - 50).",
    tests: [
      { name: "53 → 50 + 2 + 1", eingabe: "53", pruefe: pruefeFolge([50, 2, 1], [20, 10, 5], "50 + 2 + 1") },
      { name: "88 → 50 + 20 + 10 + 5 + 2 + 1", eingabe: "88", pruefe: pruefeFolge([50, 20, 10, 5, 2, 1], [], "50 + 20 + 10 + 5 + 2 + 1") },
    ],
  },
  {
    id: "s31-prim",
    seite: "S. 31 (optional)",
    titel: "Primzahlen bis n",
    text: "Schreiben Sie ein Programm, das alle Primzahlen bis zu einer vom Benutzer eingegebenen Zahl ausgibt.",
    eingabe: "30",
    tipp: "Eine Zahl ist eine Primzahl, wenn sie durch keine Zahl von 2 bis zahl-1 teilbar ist. Zwei for-Schleifen ineinander und eine bool-Variable helfen.",
    tests: [
      { name: "bis 20", eingabe: "20", pruefe: pruefeFolge([2, 3, 5, 7, 11, 13, 17, 19], [4, 6, 8, 9, 10, 12, 14, 15, 16, 18], "2 3 5 7 11 13 17 19") },
      { name: "bis 2", eingabe: "2", pruefe: pruefeFolge([2], [], "2") },
      { name: "bis 50", eingabe: "50", pruefe: pruefeFolge([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47], [25, 49, 21, 27], "die Primzahlen bis 47") },
    ],
  },
  {
    id: "s31-faktoren",
    seite: "S. 31 (optional)",
    titel: "Primfaktorzerlegung",
    text: "Viele Verschlüsselungsverfahren verwenden die Primfaktorzerlegung. Jede natürliche Zahl lässt sich als Produkt ihrer Primfaktoren darstellen, so ist z. B. die Zahl 12 darstellbar als 2 · 2 · 3. Schreiben Sie ein Programm, das eine natürliche Zahl in ihre Primfaktoren zerlegt.",
    eingabe: "360",
    tipp: "Den Teiler t in einer for-Schleife von 2 an hochzählen. Ist zahl durch t teilbar: t ausgeben, zahl durch t teilen und denselben Teiler gleich noch einmal probieren.",
    tests: [
      { name: "12 = 2 · 2 · 3", eingabe: "12", pruefe: pruefeFolge([2, 2, 3], [], "2 · 2 · 3") },
      { name: "360 = 2 · 2 · 2 · 3 · 3 · 5", eingabe: "360", pruefe: pruefeFolge([2, 2, 2, 3, 3, 5], [], "2 · 2 · 2 · 3 · 3 · 5") },
      { name: "97 ist prim", eingabe: "97", pruefe: pruefeFolge([97], [], "97") },
    ],
  },
  {
    id: "s32-1",
    seite: "S. 32, Aufgabe 1",
    titel: "Summe von 1000 bis 950",
    text: "Entwerfen Sie ein Programm (zunächst Struktogramm, dann in C++), das die ganzen Zahlen von 1000 bis 950 miteinander addiert und ausgibt. (Ergebnis: 49725)",
    eingabe: "",
    tipp: "Ob die Schleife von 950 aufwärts oder von 1000 abwärts zählt, ist egal. Wichtig: summe vor der Schleife auf 0 setzen.",
    tests: [{ name: "Ergebnis 49725", eingabe: "", pruefe: pruefeZahl(49725, "Summe") }],
  },
  {
    id: "s32-2",
    seite: "S. 32, Aufgabe 2",
    titel: "Fakultät",
    text: "Die Fakultät ist folgendermaßen definiert: n! = 1 · 2 · 3 · 4 · … · n, wobei 0! = 1. Sie gibt also das Produkt aller Zahlen zwischen 1 und n an. Entwerfen Sie ein Programm (zunächst Struktogramm, dann in C++), das die Fakultät von 10 berechnet. (Ergebnis: 3628800)\nErweiterung: Der Benutzer kann eingeben, von welcher Zahl er die Fakultät berechnet haben möchte.",
    eingabe: "10",
    tipp: "Womit muss die Variable für das Produkt starten – mit 0 oder mit 1? Probier 13! aus: Was passiert mit int?",
    tests: [{ name: "10! = 3628800", eingabe: "10", pruefe: pruefeZahl(3628800, "10! =") }],
  },
  {
    id: "s32-3",
    seite: "S. 32, Aufgabe 3",
    titel: "Dreieck aus 0-en",
    text: "Ausgabe eines Dreiecks aus 0-en mit beliebiger Zeilenanzahl, z. B. 5 Zeilen.",
    eingabe: "5",
    tipp: "Eine äußere for-Schleife für die Zeilen, eine innere für die Nullen in der Zeile. Wie viele Nullen stehen in Zeile i?",
    tests: [
      { name: "5 Zeilen", eingabe: "5", pruefe: pruefeDreieck(5) },
      { name: "3 Zeilen", eingabe: "3", pruefe: pruefeDreieck(3) },
    ],
  },
  {
    id: "s32-4",
    seite: "S. 32, Aufgabe 4",
    titel: "Getränkeautomat",
    text: "Schreiben Sie ein Programm für einen Getränkeautomaten, der Münzen von 10 Cent bis 2 Euro annehmen und Rückgeld erstatten kann. Ablauf: Getränk wählen (1 Wasser 1.00 €, 2 Apfelschorle 1.50 €), Menge eingeben, so lange Geldstücke einwerfen, bis bezahlt ist („Es fehlen noch … Euro.“), dann Rückgeld und „Bitte entnehmen Sie Ihr 1. Getraenk.“ usw.",
    eingabe: "2 2 2 1 0.5",
    tipp: "Für die Ausgabe mit zwei Nachkommastellen: #include <iomanip> und cout << fixed << setprecision(2). Rechnen in Cent (int) vermeidet Rundungsfehler.",
    tests: [],
  },
  {
    id: "s32-5",
    seite: "S. 32, Aufgabe 5",
    titel: "Dagoberts Dukaten",
    text: "Dagobert schätzt sein Vermögen auf 1 bis 2 Millionen Dukaten. Um sich die Zeit zu vertreiben, legt er seine Dukaten einmal in Quadrat- und einmal in Dreiecksform (gleichseitig), wobei er jeweils alle Münzen verwendet, ohne eine übrig zu lassen. Wie viele Dukaten besitzt Dagobert? (Lösung: 1413721)",
    eingabe: "",
    tipp: "Quadratzahlen: k · k. Dreieckszahlen: 1 + 2 + … + n = n · (n + 1) / 2. Statt eine Million Zahlen zu prüfen, kann man auch nur die Quadratzahlen durchgehen – das spart Millionen Schritte.",
    tests: [{ name: "Ergebnis 1413721", eingabe: "", pruefe: pruefeZahl(1413721, "Dagobert hat") }],
  },
  {
    id: "s32-6",
    seite: "S. 32, Aufgabe 6",
    titel: "Fibonacci-Folge",
    text: "Die Fibonacci-Folge ist eine Zahlenfolge, die Leonardo Fibonacci 1202 dazu verwendete, um Kaninchenpopulationen zu bestimmen: 1, 1, 2, 3, 5, 8, 13, … Es werden also jeweils zwei benachbarte Zahlen addiert, um auf die nächste Zahl zu kommen. Entwerfen Sie ein Programm, das die Fibonacci-Folge bis zur 20. Zahl ausgibt.\nZusatz: Der goldene Schnitt lässt sich mit den Fibonacci-Zahlen nähern: Φ ≈ fibonacci_nachher / fibonacci_vorher, z. B. 13 / 8 = 1.625 (Φ = 1.6180339887…).",
    eingabe: "",
    tipp: "Man braucht nur zwei Variablen für die letzten beiden Zahlen und eine für die neue. Achtung bei der Division für Φ: int / int!",
    tests: [{ name: "20 Fibonacci-Zahlen", eingabe: "", pruefe: pruefeFolge(FIBO.slice(0, 20), [FIBO[20]], "1, 1, 2, 3, 5 … 6765") }],
  },
  {
    id: "s32-7",
    seite: "S. 32, Aufgabe 7",
    titel: "Eulersche Zahl",
    text: "Schreiben Sie ein Programm, das die Eulersche Zahl nach folgender Formel nähert (mit Eingabe der Genauigkeit): e = 1 + 1/1! + 1/2! + 1/3! + … (e = 2.718281828459045…)",
    eingabe: "10",
    tipp: "Siehe Aufgabe 2 (Fakultät). Die Fakultät muss nicht jedes Mal neu berechnet werden: k! = (k-1)! · k. Achtung: 1 / fakultaet mit zwei int ergibt 0!",
    tests: [{ name: "Genauigkeit 10", eingabe: "10", pruefe: pruefeNahe(Math.E, 1e-4, "e ≈ 2.71828") }],
  },
];

function pruefeAnzahl(teil, soll, tipp) {
  return (aus) => {
    // 0.1 zählt auch als 0.10 (bei setprecision(2))
    const n = (String(aus).match(new RegExp("(?<![\\d.])" + teil.replace(".", "\\.") + "0?(?!\\d)", "g")) || []).length;
    if (n === soll) {
      return { ok: true, text: `${soll}-mal ${teil} – stimmt.` };
    }
    return { ok: false, text: `Erwartet ${soll}-mal ${teil}, ausgegeben ${n}-mal.${tipp && n === soll - 1 ? " " + tipp : ""}` };
  };
}

function pruefeNahe(soll, toleranz, text) {
  return (aus) => {
    const z = zahlenAus(aus);
    const treffer = z.find((x) => Math.abs(x - soll) < toleranz);
    if (treffer !== undefined) {
      return { ok: true, text: `${text} – stimmt (${treffer}).` };
    }
    return { ok: false, text: `Erwartet ${text}${z.length ? `, die letzte Zahl der Ausgabe ist ${z[z.length - 1]}` : ""}.` };
  };
}

function pruefeDreieck(n) {
  return (aus) => {
    const zeilen = String(aus)
      .split("\n")
      .filter((z) => /0/.test(z) && /^[\s0]*$/.test(z));
    if (zeilen.length !== n) {
      return { ok: false, text: `Erwartet ${n} Zeilen aus 0-en, gefunden ${zeilen.length}.` };
    }
    const anzahl = zeilen.map((z) => (z.match(/0/g) || []).length);
    for (let i = 1; i < anzahl.length; i++) {
      if (anzahl[i] <= anzahl[i - 1]) {
        return { ok: false, text: `Die Zeilen sollten nach unten länger werden (Anzahl Nullen: ${anzahl.join(", ")}).` };
      }
    }
    return { ok: true, text: `${n} Zeilen, ${anzahl.join(", ")} Nullen – ein Dreieck.` };
  };
}

if (typeof module !== "undefined") {
  module.exports = { LABOR_AUFGABEN, LABOR_VORLAGE, zahlenAus, enthaeltFolge };
}
