# Algorithmen-Koch · Struktogramme und PAP

Ein Küchenroboter kocht nach Rezepten, die als **Struktogramm nach DIN 66261** geschrieben sind. In jedem Rezept fehlen Bausteine: Die Lücken werden direkt im Struktogramm gefüllt, dann wird probegekocht – Schritt für Schritt. Funktioniert das Rezept mit **allen Testfällen**, geht es in die Freigabeprüfung (Schreibtischtest). Fünf Freigabestufen von der *Küchenhilfe* bis zum *Küchenchef*.

Erstellt für den Unterricht an der Jakob-Preh-Schule ([bsnes.de](https://www.bsnes.de)), Fachschule für Elektrotechnik, Fach Informationstechnik, 1. Schuljahr (Lerngebiet 3: Algorithmen entwickeln und codieren).

**Live-Version:** [Hier direkt anschauen](https://flowthetensor.github.io/LS-Algorithmen-Koch/)

---

## Worum geht es?

Ein Algorithmus ist wie ein Rezept: eine eindeutige Folge von Anweisungen, die jemand – oder etwas – Schritt für Schritt ausführt. Der Roboter tut genau das, was im Rezept steht, nicht mehr und nicht weniger. Steht das Öl hinter dem Ei, klebt das Ei fest. Ist die Schleifenbedingung falsch, kocht der Topf über.

Jedes Rezept lässt sich in fünf Ansichten zeigen:

| Ansicht | Norm / Sprache | Zweck |
|---|---|---|
| **Struktogramm** | DIN 66261 (Nassi-Shneiderman) | Lücken füllen, Ablauf verfolgen |
| **PAP** | Programmablaufplan nach DIN 66001 | dieselbe Logik als Flussdiagramm |
| **C++** | wie im Unterricht, mit Ablauf und Werten | welche Zeile läuft, welche Werte die Variablen gerade haben |
| **SCL** | Structured Control Language (TIA Portal, vereinfacht) | dieselbe Logik auf der SPS – Vorbereitung auf das 2. Schuljahr |

In allen Ansichten wird der gerade ausgeführte Baustein gelb markiert, Lücken sind rot.

### Richtlinie im C++-Code: Variablen zu Beginn deklarieren

Im erzeugten C++-Code stehen **alle Variablen direkt am Anfang** von `main()` bzw. der Funktion, ohne Startwert. Zugewiesen wird erst dort, wo es auch im Struktogramm passiert:

```cpp
int main() {
    int anzahl;
    int teller;

    cin >> anzahl;   // Kassensystem
    teller = 0;
    for (int i = 1; i <= anzahl; i++) {
        ...
```

Ausnahme sind Schleifenvariablen: Sie werden im Schleifenkopf deklariert, zum Beispiel der Zähler der Zählschleife (`for (int i = 1; …)`). Ein Array, das ein Sensor liefert, wird mit `einlesen(plaetze);` gefüllt und als `int plaetze[8];` deklariert.

### C++-Ansicht mit Werten

Die Ansicht **C++** zeigt beim Probekochen zwei Pfeile im Code: **gelb** = diese Zeile wurde gerade ausgeführt, **rot** = diese Zeile ist als Nächstes dran. Wie im Editor des Code-Labors stehen die Variablen mit ihren Werten **direkt in der Zeile ihrer Deklaration**:

- Variablen von `main()` in ihrer Deklarationszeile, **Parameter** in der Kopfzeile der Funktion, **lokale Variablen** (blau) in ihrer Deklarationszeile – Parameter und lokale Variablen nur, solange die Funktion läuft.
- **Referenzparameter** (`int&`, Stufe 5 mit „call by reference“) haben keinen eigenen Speicher: Ihre Karte zeigt `→ auswahl` und den Wert dieser Variablen von `main()`. Schreibt die Funktion über die Referenz, ändert sich sichtbar die Karte in `main()`.
- **`?`** = deklariert, aber noch kein Wert (nicht initialisiert) – passend zur Richtlinie oben.
- **Arrays** zeigen alle Elemente (`int[6] tempMesswerte 180 195 …`), Schleifenvariablen stehen im Schleifenkopf.
- Bei einer Verzweigung steht das Ergebnis der Bedingung in der Zeile (`belag == 2 → true`).
- Geänderte Werte sind gelb hinterlegt. Unten die **Ausgabe (cout)**. Mit **◀** bzw. **←** geht es einen Schritt zurück.

Die Idee stammt von Werkzeugen wie [Python Tutor](https://pythontutor.com). Dessen Code ist nicht übernommen (er ist nicht mehr öffentlich, und die C++-Ausführung läuft dort auf einem Server). Die C++-Ansicht mit Werten ist eine eigene Umsetzung auf Grundlage des Interpreters, läuft komplett im Browser und schickt keine Daten weg.

Bezug zum **Laborserver**: Die Rezepte arbeiten mit Sensorwerten (Ofen- und Topftemperatur) und Daten vom Kassensystem. Die Anzeigen in der Küche sind mit „→ Laborserver“ beschriftet – genau so werden im 2. Schuljahr Messwerte der Modellanlage verarbeitet.

## Code-Labor: eigener C++-Code Schritt für Schritt

Im Modus **Code-Labor** (Knopf oben rechts) schreiben die Schüler ihren eigenen C++-Quellcode zu den Aufgaben zur **for-Schleife** aus dem Skript „Einführung in C++“ (S. 31 und 32) und verfolgen ihn wie bei Python Tutor:

- **Editor** mit Zeilennummern; Tab rückt ein, Enter übernimmt die Einrückung, **Strg+Enter** führt aus. Die **Schriftgröße** lässt sich mit A− / A+ einstellen (70 bis 200 %, wird gemerkt). Der Code wird pro Aufgabe im Browser gespeichert.
- **Eingabe (cin):** Werte, die das Programm einliest, stehen vorab im Eingabefeld (durch Leerzeichen getrennt). In der Konsole erscheinen sie gelb, wie eingetippt.
- **Ablauf direkt im Quelltext:** Nach dem Ausführen markiert der Editor selbst die Zeilen – gelber Pfeil = gerade ausgeführt, roter Pfeil = als Nächstes, rot hinterlegt = Fehlerzeile. Der Editor scrollt mit. Wird der Code geändert, verschwinden die Markierungen, bis neu ausgeführt wird.
- **Speicher (Stack)** rechts oben: alle Variablen. Nicht initialisierte Variablen stehen mit `?` da, geänderte Werte sind gelb hinterlegt, Arrays erscheinen als Kästchen mit Index, jeder Funktionsaufruf bekommt einen eigenen Rahmen (auch bei Rekursion). Darunter **Konsole** und **Prüfung/Hinweise**.
- **Steuerung** unter dem Editor: ⏮ ◀ ▶ ⏭, Abspielen, Schieberegler; Tastatur: Pfeiltasten, Pos1/Ende, Leertaste – auch rückwärts, weil jeder Schritt mit seinem Speicherbild aufgezeichnet wird (bis 3000 Schritte; die Ausgabe ist immer vollständig).
- **Prüfen:** führt das Programm mit mehreren Testeingaben aus und vergleicht die Ausgabe (z. B. Primzahlen bis 20, bis 2 und bis 50). Beim Getränkeautomaten gibt es nur den Probelauf.
- **Hinweise zum Programmierstil** (außerdem: Funktion vor `main()` definiert statt nur deklariert, `==`/`!=` mit Gleitpunktzahlen): Variablen, die nicht zu Beginn des Blocks deklariert werden (auch `int i` im for-Kopf), `=` statt `==` in einer Bedingung, `;` direkt nach `for (…)` und fehlendes `#include <iomanip>`.
- **Fehlermeldungen auf Deutsch**, z. B. fehlendes Semikolon (mit der richtigen Zeile), nicht deklarierte Variable („Meinst du summe? Groß-/Kleinschreibung beachten!“), Lesen einer nicht initialisierten Variablen, Index außerhalb des Arrays (mit Verweis auf Skript S. 35), Division durch 0, Endlosschleife (nach 5 Millionen Schritten).

### Direktlinks

Über die Adresse lässt sich ein Modus direkt öffnen, z. B. für einen Link im Kursraum oder einen QR-Code:

| Link | öffnet |
|---|---|
| `…/LS-Algorithmen-Koch/#labor` | das Code-Labor (mit der zuletzt gewählten Aufgabe) |
| `…/LS-Algorithmen-Koch/#labor/s31-prim` | das Code-Labor mit einer bestimmten Aufgabe |
| `…/LS-Algorithmen-Koch/#pruefung` | die Freigabeprüfung |
| `…/LS-Algorithmen-Koch/#kochen` | Kochen · üben (wie ohne Zusatz) |

Beim Umschalten passt die Seite die Adresse selbst an – den passenden Link kann man also einfach aus der Adresszeile kopieren. Kennungen der Aufgaben: `frei`, `s31-gerade`, `s31-fuenf`, `s31-zehncent`, `s31-wechselgeld`, `s31-prim`, `s31-faktoren`, `s32-1` bis `s32-7`.

### Aufgaben im Code-Labor

| Skript | Aufgabe | Prüfung |
|---|---|---|
| S. 31 | Gerade Zahlen bis 10000 | 2, 4, … 10000 |
| S. 31 | Durch 5 teilbare Zahlen | 5, 10, … 10000 |
| S. 31 (optional) | Geldsumme in 10-Cent-Stücken | 1.13 → 11, 4.10 → 41, 2.30 → 23 Stück (ohne Runden 40 bzw. 22), 0.5, 0.09 |
| S. 31 (optional) | Wechselgeld in möglichst wenig Stücken | 53 → 50 + 2 + 1, 88 |
| S. 31 (optional) | Primzahlen bis n | bis 20, bis 2, bis 50 |
| S. 31 (optional) | Primfaktorzerlegung | 12, 360, 97 |
| S. 32 / 1 | Summe von 1000 bis 950 | 49725 |
| S. 32 / 2 | Fakultät | 10! = 3628800 |
| S. 32 / 3 | Dreieck aus 0-en | 5 und 3 Zeilen, nach unten länger |
| S. 32 / 4 | Getränkeautomat | nur Probelauf |
| S. 32 / 5 | Dagoberts Dukaten | 1413721 |
| S. 32 / 6 | Fibonacci-Folge | die ersten 20 Zahlen |
| S. 32 / 7 | Eulersche Zahl | e ≈ 2.71828 |

Dazu kommt „Eigenes Programm“ für beliebigen Code.

### Gleitpunktzahlen: Overlay „IEEE 754 ansehen“

Bei der Geldsumme in 10-Cent-Stücken steht ein Hinweis im Aufgabenfeld: 1.13 wird als `double` nur ungefähr gespeichert (1.12999999999999989…), `1.13 * 100` ergibt 112.999… und die Umwandlung in `int` schneidet auf 112 ab – deshalb vorher `round(betrag * 100)`. Der Knopf **„IEEE 754 ansehen“** öffnet ein Overlay mit der Zahl aus dem Eingabefeld:

- das Bitmuster als `float` (32 Bit) oder `double` (64 Bit), farbig getrennt in Vorzeichen, Exponent und Mantisse, dazu Exponent mit Bias und Hex-Darstellung
- den **tatsächlich gespeicherten Wert auf alle Stellen genau** (z. B. 1.12999999999999989341858963598497211933135986328125) und die Abweichung von der Eingabe
- die Umrechnung in Cent: `betrag * 100`, `int cent = betrag * 100;` (abgeschnitten) und `int cent = round(betrag * 100);`

Außerdem zeigt das Overlay zwei Grenzen: Bei sehr großen Zahlen hilft auch Runden nicht mehr (ab 2⁵³ ≈ 9 · 10¹⁵ kann `double` nicht einmal jede ganze Zahl speichern, `int` läuft schon ab 2 147 483 647 über), und Gleitpunktzahlen vergleicht man nie mit `==` / `!=` – als Schleifenabbruch droht eine Endlosschleife. Das Code-Labor gibt dazu auch einen Hinweis, sobald `==` oder `!=` mit einer Gleitpunktzahl im Programm steht.

Zum Vergleich ist der [IEEE-754-Konverter von h-schmidt.net](https://www.h-schmidt.net/FloatConverter/IEEE754de.html) verlinkt. Die Prüfung der Aufgabe enthält Eingaben, bei denen das Abschneiden auffällt (4.10, 2.30). Neue Aufgaben werden in `labor-aufgaben.js` ergänzt (Text, Tipp, Vorschlag für die Eingabe, Testfälle).

### Was der Interpreter kann

Der Interpreter (`labor-interpreter.js`) ist eine eigene Umsetzung für den Umfang des Unterrichts und läuft komplett im Browser – es wird kein Code an einen Server geschickt:

- Datentypen `int`, `short`, `long`, `long long`, `unsigned`, `char`, `bool`, `float`, `double`, `string`, `const`; Arrays mit einer und zwei Dimensionen samt Initialisierungsliste
- `cin >>`, `cout <<` mit `"\n"` (`endl` geht auch, gibt aber den Hinweis, `"\n"` zu verwenden), `fixed`, `scientific`, `setprecision`, `setw`, `setfill`, `left`, `right`
- `if`/`else`, `switch`/`case`, `for` (auch mit Komma und foreach über Arrays), `while`, `do`-`while`, `break`, `continue`
- eigene Funktionen mit Prototyp, Rückgabewert, call by value, Referenzparametern (`int &a`) und Array-Parametern, Rekursion; `sqrt`, `pow`, `abs`, `fabs`, `floor`, `ceil`, `round`, `min`, `max`, `rand`, `srand`, `time`
- verhält sich wie C++: Ganzzahl-Division schneidet ab, `int` läuft bei 2147483647 über, `double` wird mit 6 gültigen Stellen ausgegeben, `true` erscheint als `1`

Nicht unterstützt sind Zeiger, `struct`, `vector`, Klassen und Dateien – dafür erscheint eine verständliche Meldung. Die Ausgaben wurden mit g++ verglichen (Summe, Fakultät, Primzahlen, Primfaktoren, Fibonacci, Eulerzahl, Dagobert, Dreieck, Arrays, Getränkeautomat, Funktionen, do-while: alle identisch).

## Die fünf Freigabestufen

| Stufe | Thema | Rezept | Freigabe als | Was man lernt |
|---|---|---|---|---|
| 1 | Sequenz | Spiegelei braten | Küchenhilfe | Reihenfolge von Anweisungen; manche Schritte hängen voneinander ab, andere sind tauschbar |
| 2 | Verzweigung | Pizza-Ofen mit Sensor | Beikoch | einfache und verschachtelte Verzweigung, Grenzwerte testen (genau 220 °C!) |
| 3 | Zählschleife | Pfannkuchen für die Klasse | Jungkoch | `for`-Schleife, Start- und Endwert, Off-by-one-Fehler |
| 4 | Arrays | Essensausgabe **oder** Ofen-Messwerte (Umschalter oben im Auftrag, Standard: Essensausgabe) | Koch | `int`-Array mit fester Größe, Zählschleife über die Indizes 0 bis n − 1, Zugriff mit `[i]`. Essensausgabe: `int plaetze[8]` (1 = belegt, 0 = frei), Tablett an jeden belegten Platz, Essen zählen – die Anzeige „Anzahl Essen“ über den Gästen zeigt laufend den Inhalt von `essen`. Ofen-Messwerte: `int tempMesswerte[6]` vom Ofensensor T1, Höchstwert suchen |
| 5 | Funktionen | Großer und kleiner Roboter | Küchenchef | großer Roboter = Hauptprogramm (Pizza, Ofen, Warten), kleiner Roboter = Funktion `backzeitBerechnen(belag)`: der große bekommt am Teller vom Gast seinen Zettel (`auswahl`: 1 = normal, 2 = mit extra Käse), sagt dem kleinen die Zahl; der kleine legt einen eigenen Zettel an (`belag`, `minuten` – call by value), rechnet 10 Minuten bzw. bei extra Käse 1 Minute mehr und sagt die Backzeit zurück, die der große als `backzeit` auf seinen Zettel schreibt – genau ein Aufruf, nur Werte, keine Objekte |

Eine Stufe „Bedingte Schleife“ (while / do-while) gibt es bewusst nicht: Im Unterricht wird alles mit der Zählschleife gelöst.

Im erzeugten C++-Code werden Funktionen wie im Skript (S. 42) **vor `main()` deklariert** (Prototyp) und **nach `main()` definiert**. Struktogramm und PAP folgen derselben Reihenfolge: zuerst das Hauptprogramm, darunter (im PAP rechts daneben) die Funktion.

### Die Lücken je Stufe

| Stufe | Lücken | Typische Fehler, die die Testfälle aufdecken |
|---|---|---|
| 1 | 6 Arbeitsschritte in eine Reihenfolge bringen (4 von 46 656 Reihenfolgen funktionieren) | Ei ohne Öl, Herd aus, Öl ohne Pfanne |
| 2 | Bedingung (≥, ≤, =), ja- und nein-Zweig | `= 220` klappt nur bei genau 220 °C, `≤` vertauscht die Zweige |
| 3 | Startwert, Endwert, Zähl-Anweisung | `von 0 bis anzahl` backt einen Pfannkuchen zu viel – aber `von 0 bis anzahl − 1` ist richtig |
| 4 (Essensausgabe) | Schleife, Bedingung, Zählen | `bis 8` greift auf `plaetze[8]` zu – das gibt es nicht (Meldung mit den gültigen Indizes 0 bis 7); `bis 6` vergisst Platz 7; `plaetze[i] == 0` bedient die freien Plätze; `essen ← i` bzw. `essen ← 1` zählt falsch |
| 4 (Ofen-Messwerte) | Startwert, Bedingung, Merken | Start mit `tempMesswerte[6]` liegt außerhalb des Arrays, Start mit 300 ist höher als jeder Messwert; `<` sucht in die falsche Richtung; `hoechstwert ← i` merkt sich den Index statt des Werts |
| 5 | Bedingung, Aufruf, Warten | `belag == 2` ist richtig; `belag == 1` gibt beiden Pizzen die falsche Zeit; `auswahl == 2` beim kleinen Roboter: die Variable gehört dem großen Roboter (Hauptprogramm); Aufruf ohne `backzeit ←`: der große schreibt die gesagte Backzeit nicht auf, gewartet wird 0 Minuten; `backzeitBerechnen(belag)` im Hauptprogramm kennt `belag` nicht; `warten(minuten)`: `minuten` stand nur auf dem Zettel des kleinen Roboters und ist nach `return` weg; `warten(10)` klappt nur ohne extra Käse |
| 5 (Referenz) | Bedingung, Aufruf, Warten | Umschalter „call by reference“: `void backzeitBerechnen(int &belag, int &minuten)`, kein `return`. `backzeitBerechnen(backzeit, auswahl)` vertauscht die Adressen – der kleine Roboter schreibt die Backzeit in die Zeile `auswahl`, `backzeit` bleibt 0; `warten(minuten)`: so heißt die Zeile nur beim kleinen Roboter |

## Funktionsprüfung mit Testfällen

Jedes Rezept hat mehrere Testfälle (z. B. Sensor meldet 180 °C, 220 °C, 250 °C, 320 °C). Ein Rezept gilt erst dann als richtig, wenn **alle** Testfälle klappen – das ist die Funktionsprüfung, die der Lehrplan verlangt, ohne dass ein formales Testverfahren nötig ist. „Alle Testfälle prüfen“ rechnet sie ohne Animation durch und zeigt für jeden Testfall ✓ oder ✗ mit Begründung.

## Variablentabelle (Schreibtischtest)

Im Modus „Kochen · üben“ steht der Auftrag oben über die ganze Breite, darunter links die Küche mit dem Probelauf (Testfall, Schritte, Ergebnisse aller Testfälle), rechts das Rezept. Eine Variablentabelle gibt es dort nicht – die Werte sieht man in der Ansicht „C++“ und in Stufe 5 auf den Zetteln der Roboter. Die Prüfsiegel (Freigaben) erscheinen nur in der Freigabeprüfung.

In der **Freigabeprüfung** bleibt die Variablentabelle als Schreibtischtest: Sie ist abgedeckt und wird nach der Antwort mit der Auflösung Schritt für Schritt aufgedeckt (eine Zeile pro Schritt, geänderte Werte rot).

## Freigabeprüfung

Im Modus **Freigabeprüfung** zeigt das Struktogramm ein zufällig erzeugtes kleines Programm zum Thema der Stufe, z. B. eine verschachtelte Verzweigung mit Sensorwert oder eine Funktion, die zweimal aufgerufen wird. Die Frage lautet immer: *Welchen Wert hat die Variable … am Ende?*

- Die Variablentabelle ist abgedeckt – gerechnet wird im Kopf oder auf Papier.
- **5 richtige Antworten in Folge** ergeben das Prüfsiegel der Stufe; ein Fehler setzt die Serie zurück, ebenso „Andere Aufgabe“.
- Nach jeder Antwort kann man sich mit „Auflösung ansehen“ den Ablauf samt Tabelle vorspielen lassen.
- Die Prüfsiegel werden im Browser gespeichert (localStorage). „zurücksetzen“ im Feld *Freigaben* löscht sie.

## Bedienung

| Aktion | Wirkung |
|---|---|
| Stufen-Leiste (Reiter 1–6) | Rezept wechseln, ✓ = Prüfsiegel vorhanden |
| Auswahlfeld im Struktogramm | Lücke füllen (nur in der Ansicht „Struktogramm“) |
| Struktogramm / PAP / C++ / SCL | Ansicht des Rezepts wechseln |
| Testfall | Eingabe für den Probelauf wählen |
| „Schritt“ oder **→** | einen Schritt ausführen |
| **◀** oder **←** | einen Schritt zurück |
| „Probekochen“ oder **Leertaste** | automatisch ablaufen lassen / anhalten |
| „Neustart“ oder **R** | Lauf von vorn beginnen |
| Tempo | langsam, mittel, schnell |
| „Alle Testfälle prüfen“ | Funktionsprüfung des Rezepts |
| **Enter** in der Prüfung | Antwort prüfen bzw. nächste Aufgabe |
| Code-Labor: **Strg+Enter** | Programm ausführen |
| Code-Labor: **→ / ←**, Pos1 / Ende, Leertaste | Schritt vor / zurück, Anfang / Ende, abspielen |
| Mond / Sonne oben rechts | dunkles oder helles Farbschema; die Wahl wird im Browser gespeichert und gilt für alle Lernsituationen |

## Ideen für den Unterricht

- **Einstieg Sequenz:** Ohne Erklärung das Spiegelei-Rezept lösen lassen. Welche Schritte darf man tauschen, welche nicht? Wie viele richtige Reihenfolgen gibt es? (4)
- **Grenzwerte:** In Stufe 2 erst mit 250 °C testen – scheinbar klappt alles. Dann 220 °C. Warum ist der Grenzwert der wichtigste Testfall?
- **Off-by-one:** Stufe 3 mit `von 0 bis anzahl` probekochen und die Pfannkuchen zählen. Welche drei Kombinationen sind richtig?
- **Arrays:** Warum heißt der letzte Platz `plaetze[7]` und nicht `plaetze[8]`? Was passiert in der Essensausgabe mit `bis 8`? Bei den Ofen-Messwerten: Warum startet die Schleife bei `i = 1`, und warum ist `hoechstwert ← tempMesswerte[0]` ein besserer Start als eine feste Zahl?
- **Geltungsbereich:** In Stufe 5 die Bedingung auf `auswahl == 2` stellen. Die Fehlermeldung lesen und mit den Zetteln der beiden Roboter erklären: Warum kennt der kleine Roboter (Funktion) `auswahl` nicht, obwohl der Wert doch als `belag` ankommt?
- **Lokale Variablen verstehen:** Stufe 5 in der Ansicht „C++“ durchsteppen. Wann erscheinen `belag` und `minuten`, wann verschwinden sie wieder? Und was ändert sich bei „call by reference“?
- **Nicht initialisiert:** In der C++-Ansicht stehen alle Variablen zuerst mit `?` da. Was würde in echtem C++ ausgegeben, wenn man `teller` vor `teller = 0;` ausgibt?
- **Wert oder Referenz:** In Stufe 5 mit dem Umschalter oben im Auftrag zwischen „call by value“ und „call by reference“ wechseln. Bei der Wertübergabe hat jeder Roboter seinen eigenen Zettel, der große sagt dem kleinen die Zahl, der kleine sagt die Backzeit zurück. Bei der Referenzübergabe liegt in der Mitte ein gemeinsamer Zettel mit Speicheradressen (0x100, 0x104 …). Der große sagt dem kleinen nur die Adressen, der kleine notiert sie (`belag → 0x104`), geht zum gemeinsamen Zettel, liest und schreibt dort; am Zettel steht dann der zweite Name (`≙ belag`). Frage: Warum braucht die Referenzversion kein `return`?
- **Rückgabewert:** Was passiert, wenn man `backzeitBerechnen(auswahl)` aufruft, ohne das Ergebnis in `backzeit` zu speichern? Und warum klappt `warten(10)` nur bei einer der beiden Bestellungen?
- **Deklaration und Definition:** In der C++-Ansicht steht der Prototyp vor `main()`, die Definition danach. Was meldet der Compiler, wenn man den Prototyp löscht?
- **Vom Struktogramm zum Code:** Ein gelöstes Rezept in der C++-Ansicht abschreiben und in der eigenen Entwicklungsumgebung ausführen (Küchenaktionen durch `cout`-Ausgaben ersetzen).
- **Transfer zur SPS:** Dasselbe Rezept in der SCL-Ansicht. Was ist gleich, was anders (`:=`, `#`, `END_IF`)? – Vorbereitung auf die SCL-Stunde am Schuljahresende.
- **Freigabeprüfung als Wiederholung** vor der Schulaufgabe: Wer hat zuerst alle fünf Siegel?

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Seite, bindet Schriften, p5.js und die Skripte ein |
| `style.css` | Gestaltung im Corporate Design der Schule |
| `interpreter.js` | führt Struktogramme Schritt für Schritt aus (Generator), Variablen mit Geltungsbereich, erzeugt C++- und SCL-Code – reines JavaScript, ohne p5 |
| `rezepte.js` | die fünf Rezepte: Lücken, Testfälle, Küchenaktionen, Spalten der Variablentabelle, Aufgabengeneratoren der Freigabeprüfung |
| `ui.js` | Knöpfe, Auswahllisten (auch die Lücken im Struktogramm), Eingabefelder |
| `labor-interpreter.js` | Code-Labor: C++-Interpreter (Lexer, Parser, Ausführung als Generator, Aufzeichnung jedes Schritts) – reines JavaScript, ohne p5 |
| `labor-aufgaben.js` | Code-Labor: Aufgaben zur for-Schleife (Skript S. 31–32) mit Testfällen |
| `ieee754.js` | Overlay „IEEE 754 ansehen“: Bits, exakter gespeicherter Wert (mit BigInt), Umrechnung in Cent |
| `labor.js` | Code-Labor: Editor mit Ablauf-Markierungen und Schriftgröße, Stack, Konsole, Prüfung |
| `speicher.js` | Ansicht „C++“: Zeilenpfeile, Wertkarten an der Deklaration (auch Referenzen), Bedingungsergebnis, cout-Ausgabe |
| `sketch.js` | Ablauf, Zeichnen: Küche, Struktogramm, PAP, Code, Variablentabelle |
| `assets/logo-jps.png` | Logo der Jakob-Preh-Schule |
| `assets/logo-jps-hell.png` | Logo in Weiß für das dunkle Farbschema |
| `libraries/p5.min.js` | p5.js (lokal, damit die Seite auch offline läuft) |

### Ein eigenes Rezept ergänzen

In `rezepte.js` ein Objekt nach dem Muster der vorhandenen anlegen und in die Liste `REZEPTE` aufnehmen. Ein Rezept besteht aus Bausteinen:

```js
ein("temperatur", "Ofensensor", null, "int") // Eingabe mit Datentyp
zuw("teller", 0, true)                     // int teller = 0     (Standard-Datentyp int)
zuw("preis", "4.5", true, "double")        // double preis = 4.5
zuw("teller", "teller + 1")                // teller = teller + 1
wenn("temperatur >= 220", [ ... ], [ ... ]) // Verzweigung
solange("temperatur < 100", [ ... ])        // kopfgesteuerte Schleife
wiederhole("temperatur < 100", [ ... ])     // fußgesteuerte Schleife
fuer("i", "1", "anzahl", [ ... ])           // Zählschleife, Schrittweite +1
fuer("i", "10", "0", [ ... ], -2)          // Zählschleife abwärts, SW = -2 (erlaubt: -3 … +3, nicht 0)
fuer("i", "0", "7", [ ... ])               // Zählschleife über die Indizes eines Arrays
aufruf("backzeitBerechnen", ["auswahl"], "backzeit", false, false, "int")  // backzeit = backzeitBerechnen(auswahl)
rueckgabe("preis")
aktion("Herd einschalten", "herdEin();", '"Herd_ein"();', "herd", (z) => { z.k.herd = true; })
```

Ausdrücke werden in C++-Schreibweise angegeben. Im Struktogramm und im PAP erscheinen sie sprachneutral: Zuweisung mit `←`, Datentypen als Wörter (`int` → Ganzzahl, `double`/`float` → Gleitpunktzahl, `bool` → Wahrheitswert, `char` → Zeichen, `string` → Zeichenkette, `int[8]` → Ganzzahl-Array[8]), Vergleich mit `=`, `≠`, `≥`, `≤`, Verknüpfung mit `und` / `oder`, Zählschleife als „Von Ganzzahl i = 0 bis 10, SW = +1“. C++-Schreibweisen wie `int` und `==` stehen nur im erzeugten Code. Eine Küchenaktion kann mit `throw new KochFehler("…")` scheitern, wenn eine Voraussetzung fehlt.

## Lokal starten

Am einfachsten in VS Code mit der Erweiterung **Live Server**: Rechtsklick auf `index.html` → „Open with Live Server“.

## Technische Hinweise

- Läuft mit **p5.js 1.x** (lokal mitgeliefert) und **p5.js 2.x**. Dafür verzichtet der Code bewusst auf Funktionen, die sich zwischen den Versionen geändert haben (z. B. `preload`, `loadFont`).
- Die Schriften (Quicksand, Inter, JetBrains Mono) kommen von Google Fonts. Ohne Internet weicht die Seite automatisch auf Systemschriften aus.
- Alle Schleifen haben geschweifte Klammern: Der p5-Web-Editor baut in Schleifen eine Endlosschleifen-Sicherung ein, die bei Schleifen ohne Klammern fehlschlägt.
- „Schritt zurück“ startet den Lauf neu und spult bis zum vorigen Schritt vor; das geht, weil alle Abläufe mit denselben Eingaben gleich verlaufen. Auf dieselbe Weise ermittelt die C++-Ansicht die als Nächstes ausgeführte Zeile.
- Der Interpreter bricht eine Schleife nach 40 Durchläufen ab und meldet eine Endlosschleife.
- Ganzzahl-Division wird wie in C++ abgeschnitten (`7 / 2 = 3`), sobald eine Gleitpunktzahl beteiligt ist, nicht (`7.0 / 2 = 3.5`). Eine Ganzzahl-Variable schneidet zugewiesene Nachkommastellen ab.
- Die SCL-Ansicht ist bewusst vereinfacht (z. B. Ausgabe über `"HMI".Anzeige`, Arrays als Kommentar `Array[0..7] of Int`) und soll die Struktur zeigen, nicht direkt ins TIA Portal kopiert werden.
- Fehler in `draw()` werden abgefangen und als Hinweis angezeigt, statt das Programm einzufrieren.
- **Farbschema hell/dunkel:** Alle Farben stehen in zwei Paletten (`FARBE_HELL`, `FARBE_DUNKEL`); `FARBE` enthält die aktive Palette und wird beim Umschalten in place überschrieben. Die CSS-Variablen in `style.css` wechseln über die Klasse `dunkelmodus` am `<html>`-Element. Die Wahl steht im `localStorage` unter `jps-lernsituationen-farbschema` (ohne Speicher gilt die Systemeinstellung). Im dunklen Schema zeigt die Kopfzeile `assets/logo-jps-hell.png`.

## Lizenz

[![CC BY 4.0](https://img.shields.io/badge/Lizenz-CC%20BY%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by/4.0/deed.de)

**Algorithmen-Koch · Struktogramme und PAP** von **Christoph Rothaug, Jakob-Preh-Schule Bad Neustadt**, steht unter der Lizenz [Creative Commons Namensnennung 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/deed.de). Der vollständige Lizenztext steht in der Datei [`LICENSE`](LICENSE).

Du darfst das Material (Quellcode, Texte, Aufgaben und Grafiken) kopieren, weitergeben und verändern, auch kommerziell. Dafür musst du

- den Urheber nennen: *Christoph Rothaug, Jakob-Preh-Schule Bad Neustadt*,
- auf die Lizenz verlinken: <https://creativecommons.org/licenses/by/4.0/deed.de>,
- angeben, ob du etwas verändert hast.

Vorschlag für die Namensnennung: *„Algorithmen-Koch · Struktogramme und PAP“ von Christoph Rothaug, Jakob-Preh-Schule Bad Neustadt, CC BY 4.0, https://github.com/FlowTheTensor/LS-Algorithmen-Koch*

**Ausgenommen** von dieser Lizenz sind:

| Bestandteil | Rechte |
|---|---|
| `libraries/p5.min.js` | [p5.js](https://p5js.org), GNU LGPL 2.1 |
| `assets/logo-jps.png`, `assets/logo-jps-hell.png` | Logo der Jakob-Preh-Schule – alle Rechte bei der Schule |
| Schriften Quicksand, Inter, JetBrains Mono | über Google Fonts eingebunden, SIL Open Font License 1.1 |
