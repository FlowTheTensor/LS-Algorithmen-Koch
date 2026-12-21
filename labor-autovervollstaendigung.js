// Vorschläge auch für noch unvollständigen C++-Quelltext.
const LABOR_TYPWOERTER = new Set(["int", "double", "float", "char", "bool", "long", "short", "unsigned", "signed", "const", "string", "auto", "void"]);

function laborVorschlagVariablen(text, position, prefix) {
  const token = [];
  const muster = /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|#[^\n]*|[A-Za-z_]\w*|\d+(?:\.\d+)?|::|[^\s]/g;
  for (const m of text.matchAll(muster)) {
    if (m[0].startsWith("//") || m[0].startsWith("/*") || m[0][0] === "#") continue;
    token.push({ text: m[0], pos: m.index });
  }
  const t = (i) => token[i] ? token[i].text : "";
  const paare = new Map(), stapel = [];
  const zu = { "(": ")", "[": "]", "{": "}" };
  for (let i = 0; i < token.length; i++) {
    if (zu[t(i)]) stapel.push(i);
    else if (stapel.length && zu[t(stapel[stapel.length - 1])] === t(i)) {
      const start = stapel.pop();
      paare.set(start, i);
    }
  }
  const ende = (i) => paare.has(i) ? token[paare.get(i)].pos + 1 : text.length + 1;
  const bereiche = [{ von: -1, bis: text.length + 1 }];
  const block = new Map();
  for (let i = 0; i < token.length; i++) {
    if (t(i) === "{") {
      const b = { von: token[i].pos, bis: ende(i) };
      bereiche.push(b);
      block.set(i, b);
    }
  }
  const kopf = new Map();
  for (let i = 1; i < token.length; i++) {
    if (t(i) !== "(" || !paare.has(i)) continue;
    const nach = paare.get(i) + 1;
    if (t(i - 1) === "for") {
      let bis = text.length + 1;
      if (t(nach) === "{") bis = ende(nach);
      else {
        let j = nach;
        while (j < token.length && t(j) !== ";") {
          j = paare.has(j) ? paare.get(j) + 1 : j + 1;
        }
        if (j < token.length) bis = token[j].pos + 1;
      }
      const b = { von: token[i].pos, bis };
      bereiche.push(b);
      kopf.set(i, b);
    } else if (t(nach) === "{" && /^[A-Za-z_]\w*$/.test(t(i - 1)) &&
               !["if", "while", "switch", "catch"].includes(t(i - 1))) {
      const b = block.get(nach);
      if (b) {
        // Parameter gelten im Funktionsrumpf.
        kopf.set(i, { von: token[i].pos, bis: b.bis });
      }
    }
  }
  const istName = (s) => /^[A-Za-z_]\w*$/.test(s) && !LABOR_TYPWOERTER.has(s);
  const kandidaten = [];
  for (let i = 0; i < token.length && token[i].pos < position; i++) {
    let j = i;
    if (t(j) === "std" && t(j + 1) === "::" && t(j + 2) === "string") j += 2;
    if (!LABOR_TYPWOERTER.has(t(j))) continue;
    if (i > 0 && ![";", "{", "}", "(", ","].includes(t(i - 1))) continue;
    const typTeile = [];
    for (let k = i; k < j; k++) typTeile.push(t(k));
    while (LABOR_TYPWOERTER.has(t(j))) { typTeile.push(t(j)); j++; }
    if (typTeile.includes("void") || !istName(t(j)) || t(j + 1) === "(") continue;
    const typ = typTeile.join(" ").replace("std :: string", "string");
    let bereich = bereiche.filter((b) => b.von < token[i].pos && b.bis > token[i].pos)
      .sort((a, b) => (a.bis - a.von) - (b.bis - b.von))[0];
    let ungueltigerKopf = false;
    for (let k = i - 1; k >= 0; k--) {
      if (t(k) === "(" && paare.get(k) >= i) {
        if (kopf.has(k)) bereich = kopf.get(k);
        else ungueltigerKopf = true;
        break;
      }
      if ([";", "{", "}"].includes(t(k)) && t(i - 1) !== ";") break;
    }
    if (ungueltigerKopf) continue;
    while (istName(t(j))) {
      const name = t(j);
      if (token[j].pos < position && bereich && position >= bereich.von && position < bereich.bis) {
        kandidaten.push({ name, typ, pos: token[j].pos, bereich });
      }
      j++;
      while (j < token.length && ![",", ";", ")", "}"].includes(t(j))) {
        j = paare.has(j) ? paare.get(j) + 1 : j + 1;
      }
      if (t(j) !== "," || !istName(t(j + 1))) break;
      j++;
    }
  }
  kandidaten.sort((a, b) => (a.bereich.bis - a.bereich.von) - (b.bereich.bis - b.bereich.von) || b.pos - a.pos);
  const namen = new Map();
  for (const v of kandidaten) {
    if (v.name.startsWith(prefix) && !namen.has(v.name)) namen.set(v.name, { name: v.name, typ: v.typ });
  }
  return Array.from(namen.values()).sort((a, b) => a.name.localeCompare(b.name, "de"));
}

let laborVorschlagBox = null;
function laborVorschlagSchliessen() {
  if (!laborVorschlagBox) return;
  const { box, ta } = laborVorschlagBox;
  box.remove();
  ta.removeAttribute("aria-controls");
  ta.removeAttribute("aria-expanded");
  laborVorschlagBox = null;
}

function laborVorschlagWaehlen(i) {
  const s = laborVorschlagBox;
  if (!s) return;
  s.index = (i + s.liste.length) % s.liste.length;
  Array.from(s.box.children).forEach((el, k) => {
    el.classList.toggle("aktiv", k === s.index);
    el.setAttribute("aria-selected", String(k === s.index));
  });
  const aktiv = s.box.children[s.index];
  if (aktiv.offsetTop < s.box.scrollTop) s.box.scrollTop = aktiv.offsetTop;
  else if (aktiv.offsetTop + aktiv.offsetHeight > s.box.scrollTop + s.box.clientHeight)
    s.box.scrollTop = aktiv.offsetTop + aktiv.offsetHeight - s.box.clientHeight;
}

function laborVorschlagUebernehmen(i) {
  const s = laborVorschlagBox;
  if (!s) return;
  const name = s.liste[i].name;
  laborVerlaufMerken();
  s.ta.setRangeText(name, s.von, s.bis, "end");
  const ta = s.ta;
  laborVorschlagSchliessen();
  ta.dispatchEvent(new Event("input", { bubbles: true }));
  laborVorschlagSchliessen();
}

function laborVorschlaegeAnzeigen() {
  laborVorschlagSchliessen();
  const ta = ui.lEditor.elt;
  const pos = ta.selectionStart;
  if (ta.selectionEnd !== pos || laborKlammerKontext(ta.value, pos).zustand !== "code") return;
  const prefix = ta.value.slice(0, pos).match(/[A-Za-z_]\w*$/);
  if (!prefix) return;
  const von = pos - prefix[0].length;
  if (/^\s*#/.test(ta.value.slice(ta.value.lastIndexOf("\n", pos - 1) + 1, pos))) return;
  const liste = laborVorschlagVariablen(ta.value, von, prefix[0]);
  if (!liste.length || (liste.length === 1 && liste[0].name === prefix[0])) return;
  const bis = pos + (ta.value.slice(pos).match(/^\w*/) || [""])[0].length;
  const doc = ta.ownerDocument, win = doc.defaultView;
  const stil = win.getComputedStyle(ta), rect = ta.getBoundingClientRect();
  // Eine unsichtbare Textkopie liefert die Position des Cursors inklusive Tabs.
  const kopie = doc.createElement("div");
  Object.assign(kopie.style, {
    position: "fixed", visibility: "hidden", pointerEvents: "none", whiteSpace: "pre",
    left: rect.left + "px", top: rect.top + "px", width: ta.clientWidth + "px",
    boxSizing: "border-box", padding: stil.padding, font: stil.font,
    lineHeight: stil.lineHeight, tabSize: stil.tabSize
  });
  kopie.textContent = ta.value.slice(0, pos);
  const marke = doc.createElement("span");
  marke.textContent = "\u200b";
  kopie.appendChild(marke);
  doc.body.appendChild(kopie);
  const punkt = marke.getBoundingClientRect();
  kopie.remove();
  const x = punkt.left - ta.scrollLeft, y = punkt.top - ta.scrollTop;
  if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) return;
  const box = doc.createElement("div");
  box.id = "labor-vorschlaege";
  box.className = "le-vorschlaege" + (doc.documentElement.classList.contains("dunkelmodus") ? " le-vorschlaege-dunkel" : "");
  box.setAttribute("role", "listbox");
  box.setAttribute("aria-label", "Variablenvorschläge");
  liste.forEach((v, i) => {
    const zeile = doc.createElement("div");
    zeile.setAttribute("role", "option");
    const name = doc.createElement("span"), typ = doc.createElement("small");
    name.textContent = v.name;
    typ.textContent = v.typ;
    zeile.append(name, typ);
    zeile.addEventListener("mousedown", (ev) => { ev.preventDefault(); laborVorschlagUebernehmen(i); });
    box.appendChild(zeile);
  });
  doc.body.appendChild(box);
  const hoehe = box.offsetHeight, breite = box.offsetWidth;
  box.style.left = Math.max(4, Math.min(x, win.innerWidth - breite - 4)) + "px";
  box.style.top = (y + 22 + hoehe <= win.innerHeight ? y + 22 : Math.max(4, y - hoehe)) + "px";
  laborVorschlagBox = { box, ta, liste, von, bis, index: 0 };
  ta.setAttribute("aria-controls", box.id);
  ta.setAttribute("aria-expanded", "true");
  laborVorschlagWaehlen(0);
}

function laborVorschlagTaste(ev) {
  const s = laborVorschlagBox;
  if (!s || ev.ctrlKey || ev.metaKey || ev.altKey) return false;
  if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
    ev.preventDefault();
    laborVorschlagWaehlen(s.index + (ev.key === "ArrowDown" ? 1 : -1));
  } else if (ev.key === "Tab" || ev.key === "Enter") {
    ev.preventDefault();
    laborVorschlagUebernehmen(s.index);
  } else if (ev.key === "Escape") {
    ev.preventDefault();
    laborVorschlagSchliessen();
  } else return false;
  return true;
}
