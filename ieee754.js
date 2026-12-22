// =============================================================================
//  ieee754.js – Overlay: Wie wird eine Kommazahl nach IEEE 754 gespeichert?
// =============================================================================
//  Zeigt für eine eingegebene Zahl als float (32 Bit) oder double (64 Bit):
//    - die Bits, aufgeteilt in Vorzeichen, Exponent und Mantisse
//    - den tatsächlich gespeicherten Wert, exakt auf alle Stellen
//    - was beim Rechnen „mal 100“ und bei der Umwandlung in int passiert
//  Die exakte Dezimaldarstellung wird mit BigInt berechnet:
//  Wert = Mantisse · 2^e  →  bei e < 0:  Mantisse · 5^(-e) / 10^(-e)
// =============================================================================

const ieee = { offen: false, typ: "double", el: null };

function oeffneIeee(startwert) {
  if (!ieee.el) {
    baueIeee();
  }
  ieee.el.querySelector("#ieee-zahl").value = String(startwert === undefined ? "1.13" : startwert);
  ieee.el.style.display = "flex";
  ieee.offen = true;
  ieeeAktualisieren();
  setTimeout(() => ieee.el.querySelector("#ieee-zahl").focus(), 30);
}

function schliesseIeee() {
  if (ieee.el) {
    ieee.el.style.display = "none";
  }
  ieee.offen = false;
}

function baueIeee() {
  const el = document.createElement("div");
  el.className = "ieee-overlay";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", "Gleitpunktzahl nach IEEE 754");
  el.innerHTML = `
    <div class="ieee-karte">
      <div class="ieee-kopf">
        <h2>Gleitpunktzahl nach IEEE 754</h2>
        <button class="ieee-zu" title="Schließen (Esc)" aria-label="Schließen">✕</button>
      </div>
      <div class="ieee-zeile ieee-eingabe">
        <label for="ieee-zahl">Zahl</label>
        <input id="ieee-zahl" type="text" inputmode="decimal" autocomplete="off" spellcheck="false">
        <div class="ieee-wahl" role="group" aria-label="Datentyp">
          <button data-typ="float">float · 32 Bit</button>
          <button data-typ="double">double · 64 Bit</button>
        </div>
      </div>
      <div id="ieee-inhalt"></div>
      <p class="ieee-fuss">
        So rechnet der Computer mit jeder Kommazahl: Nur Zahlen, die sich als Summe von Zweierpotenzen schreiben lassen
        (z. B. 0.5, 0.25, 4.75), werden genau gespeichert. Alle anderen – auch 0.1 oder 1.13 – werden auf die nächste
        speicherbare Zahl gerundet.<br>
        Zum Vergleich: <a href="https://www.h-schmidt.net/FloatConverter/IEEE754de.html" target="_blank" rel="noopener">IEEE-754-Konverter von h-schmidt.net</a> (nur float)
      </p>
    </div>`;
  document.body.appendChild(el);
  ieee.el = el;
  el.addEventListener("mousedown", (ev) => {
    if (ev.target === el) {
      schliesseIeee();
    }
  });
  el.querySelector(".ieee-zu").addEventListener("click", schliesseIeee);
  el.querySelector("#ieee-zahl").addEventListener("input", ieeeAktualisieren);
  el.querySelectorAll(".ieee-wahl button").forEach((b) =>
    b.addEventListener("click", () => {
      ieee.typ = b.dataset.typ;
      ieeeAktualisieren();
    })
  );
  document.addEventListener("keydown", (ev) => {
    if (ieee.offen && ev.key === "Escape") {
      schliesseIeee();
    }
  });
}

// --- Rechnen --------------------------------------------------------------------
// Bits, Felder und exakter Wert einer Zahl als float oder double
function ieeeZerlege(x, typ) {
  const doppelt = typ === "double";
  const expBits = doppelt ? 11 : 8;
  const manBits = doppelt ? 52 : 23;
  const bias = doppelt ? 1023 : 127;
  const puffer = new DataView(new ArrayBuffer(8));
  let bits;
  if (doppelt) {
    puffer.setFloat64(0, x);
    bits = puffer.getBigUint64(0).toString(2).padStart(64, "0");
  } else {
    puffer.setFloat32(0, x);
    bits = puffer.getUint32(0).toString(2).padStart(32, "0");
  }
  const vz = bits[0];
  const expRoh = parseInt(bits.slice(1, 1 + expBits), 2);
  const man = bits.slice(1 + expBits);
  const gespeichert = doppelt ? x : Math.fround(x);
  const r = { bits, vz, exp: bits.slice(1, 1 + expBits), man, expRoh, bias, gespeichert, sonder: null };
  if (expRoh === (1 << expBits) - 1) {
    r.sonder = /^0+$/.test(man) ? (vz === "1" ? "-unendlich" : "unendlich") : "NaN (keine Zahl)";
    return r;
  }
  // Wert = m · 2^e mit ganzzahligem m
  let m = BigInt("0b" + (man || "0"));
  let e;
  if (expRoh === 0) {
    e = 1 - bias - manBits; // subnormal: ohne führende 1
  } else {
    m += 1n << BigInt(manBits);
    e = expRoh - bias - manBits;
  }
  r.e2 = expRoh === 0 ? 1 - bias : expRoh - bias;
  r.exakt = (vz === "1" ? "-" : "") + bigDezimal(m, e);
  return r;
}

// m · 2^e als exakte Dezimalzahl
function bigDezimal(m, e) {
  if (m === 0n) {
    return "0";
  }
  if (e >= 0) {
    return (m << BigInt(e)).toString();
  }
  const k = -e;
  let ziffern = (m * 5n ** BigInt(k)).toString();
  if (ziffern.length <= k) {
    ziffern = "0".repeat(k - ziffern.length + 1) + ziffern;
  }
  const ganz = ziffern.slice(0, ziffern.length - k);
  const nach = ziffern.slice(ziffern.length - k).replace(/0+$/, "");
  return nach ? `${ganz}.${nach}` : ganz;
}

// Wie C++ eine Zahl mit vielen Stellen anzeigen würde (setprecision(17))
function ieeeKurz(x) {
  if (!isFinite(x)) {
    return String(x);
  }
  return formatG(x, 17);
}

// --- Anzeige -------------------------------------------------------------------------
function ieeeAktualisieren() {
  const el = ieee.el;
  el.querySelectorAll(".ieee-wahl button").forEach((b) => b.classList.toggle("aktiv", b.dataset.typ === ieee.typ));
  const roh = el.querySelector("#ieee-zahl").value.trim().replace(",", ".");
  const inhalt = el.querySelector("#ieee-inhalt");
  if (!/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(roh)) {
    inhalt.innerHTML = `<p class="ieee-leer">Gib eine Zahl ein, z. B. 1.13 oder 0.1</p>`;
    return;
  }
  const x = Number(roh);
  const z = ieeeZerlege(x, ieee.typ);
  const doppelt = ieee.typ === "double";
  const gruppe = (s, n) => s.replace(new RegExp(`(.{${n}})(?=.)`, "g"), "$1 ");
  const hex = (doppelt ? BigInt("0b" + z.bits).toString(16).padStart(16, "0") : parseInt(z.bits, 2).toString(16).padStart(8, "0")).toUpperCase();

  let html = `
    <div class="ieee-bits" aria-label="Bitmuster">
      <span class="ieee-vz" title="Vorzeichen">${z.vz}</span><span class="ieee-exp" title="Exponent">${z.exp}</span><span class="ieee-man" title="Mantisse">${gruppe(z.man, 4)}</span>
    </div>
    <div class="ieee-legende">
      <span><i class="ieee-vz"></i>Vorzeichen (1 Bit): ${z.vz === "1" ? "negativ" : "positiv"}</span>
      <span><i class="ieee-exp"></i>Exponent (${z.exp.length} Bit): ${z.expRoh}${z.sonder ? "" : ` − ${z.bias} = <b>${z.e2}</b>`}</span>
      <span><i class="ieee-man"></i>Mantisse (${z.man.length} Bit): ${z.expRoh === 0 ? "0" : "1"}.${z.man.replace(/0+$/, "") || "0"}₂</span>
      <span class="ieee-hex">Hex: 0x${hex}</span>
    </div>`;
  if (z.sonder) {
    html += `<p class="ieee-wert">Gespeichert: <b>${z.sonder}</b></p>`;
    inhalt.innerHTML = html;
    return;
  }
  const genau = bigGleich(roh, z.exakt);
  const differenz = dezimalDifferenz(z.exakt, roh); // exakt: gespeichert − eingegeben
  html += `
    <table class="ieee-tabelle">
      <tr><th>eingegeben</th><td class="mono">${roh}</td></tr>
      <tr><th>tatsächlich gespeichert</th><td class="mono ${genau ? "ok" : "warn"}">${z.exakt}</td></tr>
      <tr><th></th><td class="${genau ? "ok" : "warn"}">${
        genau ? "✓ wird genau gespeichert" : `✗ nicht genau speicherbar – ${differenz.negativ ? "etwas zu klein" : "etwas zu groß"} (Abweichung ≈ ${differenz.text})`
      }</td></tr>
    </table>`;
  // Was passiert bei der Umwandlung in Cent?
  const mal = doppelt ? z.gespeichert * 100 : Math.fround(z.gespeichert * 100);
  const abgeschnitten = Math.trunc(mal);
  const gerundet = Math.round(mal);
  const INT_MAX = 2147483647;
  const zuGrossInt = Math.abs(mal) > INT_MAX;
  const zuGrossGenau = Math.abs(mal) >= 2 ** (doppelt ? 53 : 24); // ab hier nicht einmal mehr jede ganze Zahl
  const intZelle = (w, ok) =>
    zuGrossInt
      ? `<td class="mono warn">passt nicht in int (höchstens 2147483647) – Überlauf!</td>`
      : `<td class="mono ${ok ? "ok" : abgeschnitten !== gerundet ? "warn" : ""}">${w}${!ok && abgeschnitten !== gerundet ? "  ← Nachkommastellen abgeschnitten!" : ""}</td>`;
  html += `
    <div class="ieee-cent">
      <div class="ieee-cent-titel">In Cent umrechnen: <code>${doppelt ? "double" : "float"} betrag = ${roh};</code></div>
      <table class="ieee-tabelle">
        <tr><th><code>betrag * 100</code></th><td class="mono">${ieeeKurz(mal)}</td></tr>
        <tr><th><code>int cent = betrag * 100;</code></th>${intZelle(abgeschnitten, false)}</tr>
        <tr><th><code>int cent = round(betrag * 100);</code></th>${intZelle(gerundet, true)}</tr>
      </table>
      ${
        zuGrossGenau || zuGrossInt
          ? `<p class="ieee-warnung">Bei so großen Zahlen hilft auch Runden nicht mehr: ${
              zuGrossGenau
                ? `Ab 2<sup>${doppelt ? 53 : 24}</sup> ≈ ${doppelt ? "9 · 10<sup>15</sup>" : "16,7 Millionen"} kann ${doppelt ? "double" : "float"} nicht einmal mehr jede ganze Zahl speichern – die Cent-Stellen sind dann schon beim Speichern verloren. `
                : ""
            }${zuGrossInt ? "Außerdem reicht int nur bis 2 147 483 647 (long long bis etwa 9,2 · 10<sup>18</sup>)." : ""}</p>`
          : ""
      }
    </div>
    <div class="ieee-achtung">
      <b>Achtung bei Vergleichen:</b> Zwei Gleitpunktzahlen nie mit <code>==</code> oder <code>!=</code> vergleichen –
      z. B. ist <code>0.1 + 0.2 == 0.3</code> falsch. Als Schleifenabbruch (<code>for (x = 0; x != 1; x = x + 0.1)</code>)
      entsteht so eine Endlosschleife. Besser mit <code>&lt;</code> / <code>&gt;</code> vergleichen oder mit Toleranz:
      <code>fabs(a - b) &lt; 0.0001</code>.
    </div>`;
  inhalt.innerHTML = html;
}

// Exakte Differenz a − b zweier Dezimalzahlen (als Text), Ergebnis grob gerundet
function dezimalDifferenz(a, b) {
  const zerlege = (s) => {
    let t = String(s).replace(/^\+/, "");
    let exp = 0;
    const m = t.match(/[eE]([-+]?\d+)$/);
    if (m) {
      exp = Number(m[1]);
      t = t.slice(0, m.index);
    }
    const neg = t.startsWith("-");
    t = t.replace("-", "");
    const [g, n = ""] = t.split(".");
    return { z: BigInt((neg ? "-" : "") + (g + n || "0")), stellen: n.length - exp };
  };
  const x = zerlege(a);
  const y = zerlege(b);
  const st = Math.max(x.stellen, y.stellen);
  const d = x.z * 10n ** BigInt(st - x.stellen) - y.z * 10n ** BigInt(st - y.stellen);
  const negativ = d < 0n;
  const ziffern = (negativ ? -d : d).toString();
  // als Zahl mit 2 gültigen Stellen: Ziffern · 10^(−st)
  let exp10 = ziffern.length - 1 - st;
  if (exp10 >= 0 && exp10 < 6) {
    // Abweichung ab 1: als normale Zahl (z. B. „1“ oder „2,5“)
    const zahl = Number(d) / 10 ** st;
    return { negativ, text: Math.abs(zahl).toLocaleString("de-DE", { maximumFractionDigits: 2 }) };
  }
  // auf 2 gültige Stellen runden (z. B. 1.066 → 1.1)
  let v = Math.round(Number(ziffern.slice(0, 3).padEnd(3, "0")) / 10) / 10;
  if (v >= 10) {
    v /= 10;
    exp10++;
  }
  const mant = v.toFixed(1);
  return { negativ, text: `${mant.replace(".", ",")} · 10<sup>${String(exp10).replace("-", "−")}</sup>` };
}

// Ist der exakte Wert gleich der eingegebenen Dezimalzahl (z. B. "0.50" = "0.5")?
function bigGleich(roh, exakt) {
  const norm = (s) => {
    let t = s.replace(/^\+/, "");
    if (/e/i.test(t)) {
      return null;
    }
    if (t.indexOf(".") >= 0) {
      t = t.replace(/0+$/, "").replace(/\.$/, "");
    }
    t = t.replace(/^(-?)0+(?=\d)/, "$1");
    return t;
  };
  const a = norm(roh);
  return a !== null && a === norm(exakt);
}
