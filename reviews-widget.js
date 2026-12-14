/* Loan Studio Google reviews, used wherever a page has <div class="ls-reviews" data-limit="6"></div>.
   Where the reviews come from, in order:
   1. /api/reviews: live from Google (netlify/functions/reviews.mjs), once the Google Business Profile API is set up.
   2. /reviews-fallback.json: real Google reviews saved in the site, so there's always something to show.
   3. A plain link to the reviews on Google. Never an empty or "Not Found" box. */
(function () {
  var GOOGLE = 'https://www.google.com/maps/place/?q=place_id:ChIJ62eNMWlP1moR6lckLVtvUCU';

  function getJSON(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) { if (!d || !d.reviews || !d.reviews.length) throw 0; return d; });
  }
  var dataP;
  window.lsReviews = function () {
    return dataP || (dataP = getJSON('/api/reviews').catch(function () { return getJSON('/reviews-fallback.json'); }));
  };

  var boxes = [].slice.call(document.querySelectorAll('.ls-reviews'));
  if (!boxes.length) return;

  var css = document.createElement('style');
  css.textContent =
    '.ls-reviews{width:100%}' +
    '.ls-rv-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:1rem;margin-bottom:1.25rem;padding:1.1rem 1.5rem;border-radius:12px;background:#f9f8f0;color:#0f2e2e}' +
    '.ls-rv-score{display:flex;flex-wrap:wrap;align-items:center;gap:.6rem;font-size:1rem}.ls-rv-score b{font-size:1.5rem}' +
    '.ls-rv-stars{color:#f5b400;letter-spacing:1px}' +
    '.ls-rv-btn{display:inline-block;padding:.55rem 1.3rem;border:0;border-radius:24px;background:#e04e08;color:#fff !important;font:inherit;font-size:.9rem;font-weight:600;text-decoration:none;cursor:pointer}.ls-rv-btn:hover{background:#c54305}' +
    '.ls-rv-grid{display:grid;gap:1rem;grid-template-columns:1fr}' +
    '@media(min-width:768px){.ls-rv-grid{grid-template-columns:repeat(2,1fr)}}@media(min-width:1024px){.ls-rv-grid{grid-template-columns:repeat(3,1fr)}}' +
    '.ls-rv-card{display:flex;flex-direction:column;gap:.75rem;padding:1.4rem;border-radius:12px;background:#f9f8f0;color:#0f2e2e;text-align:left}' +
    '.ls-rv-who{display:flex;align-items:center;gap:.75rem}.ls-rv-who i{display:grid;place-items:center;flex:none;width:2.5rem;height:2.5rem;border-radius:50%;background:#0f2e2e;color:#cddf5e;font-style:normal;font-weight:600}' +
    '.ls-rv-who b{display:block;font-size:.95rem}.ls-rv-who small{color:#66797a;font-size:.8rem}' +
    '.ls-rv-card p{margin:0;font-size:.95rem;line-height:1.55;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:5;overflow:hidden}' +
    '.ls-rv-card.open p{-webkit-line-clamp:unset;display:block}' +
    '.ls-rv-more{align-self:flex-start;padding:0;border:0;background:none;color:#e04e08;font:inherit;font-size:.85rem;font-weight:600;cursor:pointer}' +
    '.ls-rv-foot{margin-top:1.5rem;text-align:center}' +
    // phones: three reviews is plenty, except on the reviews page
    '@media(max-width:639px){.ls-reviews:not([data-more]) .ls-rv-card:nth-child(n+4){display:none}}' +
    '.ls-rv-load{min-height:14rem;border-radius:12px;background:rgba(249,248,240,.08)}';
  document.head.appendChild(css);

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function link(text, cls) { var a = el('a', cls, text); a.href = GOOGLE; a.target = '_blank'; a.rel = 'noopener'; return a; }
  function ago(iso) {
    var d = Math.round((Date.now() - new Date(iso)) / 864e5);
    return d < 1 ? 'today' : d < 2 ? 'yesterday' : d < 14 ? d + ' days ago' : d < 60 ? Math.round(d / 7) + ' weeks ago' : d < 365 ? Math.round(d / 30) + ' months ago' : Math.round(d / 365) + (d < 548 ? ' year ago' : ' years ago');
  }
  function card(r) {
    var c = el('div', 'ls-rv-card'), who = el('div', 'ls-rv-who'), n = el('div'), p = el('p', '', r.text);
    who.appendChild(el('i', '', r.name.charAt(0).toUpperCase()));
    n.appendChild(el('b', '', r.name)); if (r.date) n.appendChild(el('small', '', ago(r.date)));
    who.appendChild(n); c.appendChild(who);
    c.appendChild(el('span', 'ls-rv-stars', '★★★★★'));
    c.appendChild(p);
    var more = el('button', 'ls-rv-more', 'Read more'); more.type = 'button'; more.hidden = true;
    more.onclick = function () { var open = c.classList.toggle('open'); more.textContent = open ? 'Show less' : 'Read more'; };
    c.appendChild(more);
    return c;
  }

  function render(box, d) {
    var limit = +box.getAttribute('data-limit') || 6, shown = 0;
    var head = el('div', 'ls-rv-head'), score = el('div', 'ls-rv-score');
    score.appendChild(el('b', '', (+d.rating || 5).toFixed(1)));
    score.appendChild(el('span', 'ls-rv-stars', '★★★★★'));
    score.appendChild(el('span', '', (d.total || d.reviews.length) + ' reviews on Google'));
    head.appendChild(score); head.appendChild(link('See all on Google', 'ls-rv-btn'));
    var grid = el('div', 'ls-rv-grid'), foot = el('div', 'ls-rv-foot');
    function add() { d.reviews.slice(shown, shown + limit).forEach(function (r) { grid.appendChild(card(r)); }); shown += limit; if (shown >= d.reviews.length) foot.remove(); fitMore(box); }
    // The reviews page lets people keep reading
    if (box.hasAttribute('data-more')) { var b = el('button', 'ls-rv-btn', 'Show more reviews'); b.type = 'button'; b.onclick = add; foot.appendChild(b); }
    box.textContent = '';
    box.appendChild(head); box.appendChild(grid); add();
    if (foot.firstChild && shown < d.reviews.length) box.appendChild(foot);
    box.setAttribute('data-state', 'ready');
    fitMore(box);
  }
  function fitMore(box) {
    [].forEach.call(box.querySelectorAll('.ls-rv-card:not(.open)'), function (c) {
      var p = c.querySelector('p'); c.querySelector('.ls-rv-more').hidden = p.scrollHeight <= p.clientHeight + 2;
    });
  }
  var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(function () { boxes.forEach(fitMore); }, 200); });
  function noReviews(box) {
    var head = el('div', 'ls-rv-head');
    head.style.justifyContent = 'center';
    head.appendChild(el('span', '', 'Rated 5.0 by our clients on Google'));
    head.appendChild(link('Read our reviews', 'ls-rv-btn'));
    box.textContent = ''; box.appendChild(head); box.setAttribute('data-state', 'link');
  }

  boxes.forEach(function (box) { box.appendChild(el('div', 'ls-rv-load')); });
  window.lsReviews().then(function (d) { boxes.forEach(function (b) { render(b, d); }); }, function () { boxes.forEach(noReviews); });
})();
