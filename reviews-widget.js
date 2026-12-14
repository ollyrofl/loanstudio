/* Loan Studio Google reviews, used wherever a page has <div class="ls-reviews" data-limit="6"></div>.
   1. Shows the live Elfsight Google Reviews widget (managed in the Elfsight account).
   2. If that doesn't load (blocked, view limit reached, service down), shows real reviews saved in /reviews-fallback.json.
   3. If even that fails, shows a plain link to the reviews on Google. Never an empty or "Not Found" box.
   Refresh the saved reviews with: node scripts/refresh-reviews.cjs */
(function () {
  var APP = '31bc530f-2c81-41d7-817c-ce41759f6020';
  var GOOGLE = 'https://www.google.com/maps/place/?q=place_id:ChIJ62eNMWlP1moR6lckLVtvUCU';
  var WAIT = 9000; // ms after the box comes into view before giving up on the live widget
  var boxes = [].slice.call(document.querySelectorAll('.ls-reviews'));
  if (!boxes.length) return;

  var css = document.createElement('style');
  css.textContent =
    '.ls-reviews{width:100%}' +
    '.ls-rv-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:1rem;margin-bottom:1.25rem;padding:1.1rem 1.5rem;border-radius:12px;background:#f9f8f0;color:#0f2e2e;font-family:inherit}' +
    '.ls-rv-score{display:flex;align-items:center;gap:.6rem;font-size:1rem}.ls-rv-score b{font-size:1.5rem}' +
    '.ls-rv-stars{color:#f5b400;letter-spacing:1px}' +
    '.ls-rv-btn{display:inline-block;padding:.55rem 1.3rem;border-radius:24px;background:#e04e08;color:#fff !important;font-size:.9rem;font-weight:600;text-decoration:none}.ls-rv-btn:hover{background:#c54305}' +
    '.ls-rv-grid{display:grid;gap:1rem;grid-template-columns:1fr}' +
    '@media(min-width:768px){.ls-rv-grid{grid-template-columns:repeat(2,1fr)}}@media(min-width:1024px){.ls-rv-grid{grid-template-columns:repeat(3,1fr)}}' +
    '.ls-rv-card{display:flex;flex-direction:column;gap:.75rem;padding:1.4rem;border-radius:12px;background:#f9f8f0;color:#0f2e2e;text-align:left}' +
    '.ls-rv-who{display:flex;align-items:center;gap:.75rem}.ls-rv-who i{display:grid;place-items:center;flex:none;width:2.5rem;height:2.5rem;border-radius:50%;background:#0f2e2e;color:#cddf5e;font-style:normal;font-weight:600}' +
    '.ls-rv-who b{display:block;font-size:.95rem}.ls-rv-who small{color:#66797a;font-size:.8rem}' +
    '.ls-rv-card p{margin:0;font-size:.95rem;line-height:1.55;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:5;overflow:hidden}' +
    '.ls-rv-card a{margin-top:auto;color:#e04e08;font-size:.85rem;font-weight:600;text-decoration:none}' +
    '.ls-rv-only{text-align:center}';
  document.head.appendChild(css);

  var dataP;
  function data() {
    return dataP || (dataP = fetch('/reviews-fallback.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }));
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function link(text, cls) { var a = el('a', cls, text); a.href = GOOGLE; a.target = '_blank'; a.rel = 'noopener'; return a; }
  function ago(iso) {
    var d = Math.round((Date.now() - new Date(iso)) / 864e5);
    return d < 1 ? 'today' : d < 14 ? d + ' days ago' : d < 60 ? Math.round(d / 7) + ' weeks ago' : d < 365 ? Math.round(d / 30) + ' months ago' : Math.round(d / 365) + (d < 548 ? ' year ago' : ' years ago');
  }

  function fallback(box) {
    if (box.getAttribute('data-state') === 'fallback') return;
    box.setAttribute('data-state', 'fallback');
    box.textContent = '';
    data().then(function (d) {
      var head = el('div', 'ls-rv-head'), score = el('div', 'ls-rv-score');
      score.appendChild(el('b', '', d.rating.toFixed(1)));
      score.appendChild(el('span', 'ls-rv-stars', '★★★★★'));
      score.appendChild(el('span', '', d.total + ' reviews on Google'));
      head.appendChild(score); head.appendChild(link('See all reviews', 'ls-rv-btn'));
      var grid = el('div', 'ls-rv-grid');
      d.reviews.slice(0, +box.getAttribute('data-limit') || 6).forEach(function (r) {
        var c = el('div', 'ls-rv-card'), who = el('div', 'ls-rv-who'), n = el('div');
        who.appendChild(el('i', '', r.name.charAt(0).toUpperCase()));
        n.appendChild(el('b', '', r.name)); n.appendChild(el('small', '', ago(r.date)));
        who.appendChild(n); c.appendChild(who);
        c.appendChild(el('span', 'ls-rv-stars', '★★★★★'));
        c.appendChild(el('p', '', r.text));
        var a = el('a', '', 'Read on Google'); a.href = /^https:\/\/www\.google\.com\//.test(r.url) ? r.url : GOOGLE; a.target = '_blank'; a.rel = 'noopener';
        c.appendChild(a); grid.appendChild(c);
      });
      box.appendChild(head); box.appendChild(grid);
    }).catch(function () {
      var head = el('div', 'ls-rv-head ls-rv-only');
      head.style.justifyContent = 'center';
      head.appendChild(el('span', '', 'Rated 5.0 by our clients on Google'));
      head.appendChild(link('Read our reviews', 'ls-rv-btn'));
      box.appendChild(head);
    });
  }

  // The live widget draws into a shadow root; count it as working once real review text is in there
  function rendered(app) {
    var host = app.querySelector('*');
    var all = [app].concat([].slice.call(app.querySelectorAll('*')));
    var text = '';
    all.forEach(function (e) { if (e.shadowRoot) text += e.shadowRoot.textContent; });
    text += app.textContent;
    return app.offsetHeight > 150 && text.replace(/\s+/g, ' ').length > 200 && !!host;
  }

  var failed = false;
  var s = document.createElement('script');
  s.src = 'https://elfsightcdn.com/platform.js'; s.async = true;
  s.onerror = function () { failed = true; boxes.forEach(fallback); };
  document.head.appendChild(s);

  boxes.forEach(function (box) {
    var app = el('div', 'elfsight-app-' + APP);
    app.setAttribute('data-elfsight-app-lazy', '');
    box.appendChild(app);
    if (failed) return fallback(box);
    var watch = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      watch.disconnect();
      var start = Date.now();
      (function check() {
        if (box.getAttribute('data-state') === 'fallback') return;
        if (rendered(app)) return box.setAttribute('data-state', 'live');
        if (Date.now() - start > WAIT) return fallback(box);
        setTimeout(check, 500);
      })();
    }, { rootMargin: '100px' });
    watch.observe(box);
  });
})();
