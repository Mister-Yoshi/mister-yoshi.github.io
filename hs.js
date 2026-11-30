/* HS / CFH – gedeelde hulpjes voor alle HS-pagina's (laden vóór het eigen script van de pagina). */
(function (w) {
  // Tweetalige tekst: T("Vertrek", "Départs") -> beide talen, CSS toont de gekozen taal
  function T(nl, fr) { return '<span class="nl">' + nl + '</span><span class="fr">' + fr + "</span>"; }
  // HTML-veilig maken
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }
  // localStorage als JSON: ls(k) lezen, ls(k, v) schrijven, ls(k, null) wissen
  function ls(k, v) {
    try {
      if (v === undefined) return JSON.parse(localStorage.getItem(k));
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v));
    } catch (e) { return null; }
  }
  // Gedeelde taalkeuze van alle HS-pagina's ({nl:true, fr:false})
  function lang() { var l = ls("hsstart4"); return l && (l.nl || l.fr) ? { nl: !!l.nl, fr: !!l.fr } : { nl: true, fr: false }; }
  // Het HS-logo: drie schuine blokken in rood, blauw en grijs
  function logo(h) {
    return '<svg viewBox="0 0 48 30" height="' + (h || 30) + '" aria-hidden="true"><path d="M10 2h12L14 28H2z" fill="#ff4136"/><path d="M24 2h12l-8 26H16z" fill="#4d7cff"/><path d="M38 2h8l-8 26h-8z" fill="#a5a8ab"/></svg>';
  }
  w.HS = { T: T, esc: esc, ls: ls, lang: lang, logo: logo };
  if (!w.T) w.T = T;
  if (!w.esc) w.esc = esc;
  if (!w.ls) w.ls = ls;
})(window);
