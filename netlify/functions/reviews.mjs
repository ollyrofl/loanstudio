// GET /api/reviews: Loan Studio's Google reviews, straight from the Google Business Profile API.
// Returns the same shape as /reviews-fallback.json: { rating, total, saved, reviews: [{ name, text, date, url }] }.
// Until the API is set up (see scripts/REVIEWS-API-SETUP.md), or if Google fails, it answers with no reviews
// (200, cached) and the site shows the saved reviews instead.
// Netlify environment variables: GBP_CLIENT_ID, GBP_CLIENT_SECRET, GBP_REFRESH_TOKEN
// (optional: GBP_ACCOUNT, e.g. "accounts/123", and GBP_LOCATION, e.g. "locations/456", to skip the lookup).

const PLACE_ID = 'ChIJ62eNMWlP1moR6lckLVtvUCU';
const GOOGLE = 'https://www.google.com/maps/place/?q=place_id:' + PLACE_ID;
const MAX_PAGES = 4; // 50 reviews a page, newest first

const json = (body, status, cacheSeconds) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json',
    'Cache-Control': 'public, max-age=300',
    // Netlify's CDN keeps the answer, so Google is asked a few times a day at most
    'Netlify-CDN-Cache-Control': `public, durable, s-maxage=${cacheSeconds}, stale-while-revalidate=86400`,
  },
});

async function get(url, token) {
  const r = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
  if (!r.ok) throw new Error(`${r.status} from ${url.split('?')[0]}: ${(await r.text()).slice(0, 300)}`);
  return r.json();
}

// Google adds an English translation to reviews written in other languages: show the English
const clean = text => {
  const t = text.match(/\(Translated by Google\)\s*([\s\S]*?)\s*\(Original\)/) || text.match(/\(Translated by Google\)\s*([\s\S]*)$/);
  return (t ? t[1] : text).trim();
};

export default async () => {
  const { GBP_CLIENT_ID: id, GBP_CLIENT_SECRET: secret, GBP_REFRESH_TOKEN: refresh } = process.env;
  // cached for an hour, so pages don't wait on this function while the API isn't set up (a deploy clears it)
  if (!id || !secret || !refresh) return json({ status: 'not set up', reviews: [] }, 200, 3600);
  try {
    const t = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: 'refresh_token' }),
    }).then(r => r.json());
    if (!t.access_token) throw new Error('token: ' + JSON.stringify(t).slice(0, 300));
    const token = t.access_token;

    // Find Loan Studio's profile, by its Google Maps place ID
    let account = process.env.GBP_ACCOUNT, location = process.env.GBP_LOCATION;
    if (!account || !location) {
      const { accounts = [] } = await get('https://mybusinessaccountmanagement.googleapis.com/v1/accounts', token);
      for (const a of accounts) {
        const { locations = [] } = await get(`https://mybusinessbusinessinformation.googleapis.com/v1/${a.name}/locations?readMask=name,title,metadata&pageSize=100`, token);
        const hit = locations.find(l => l.metadata?.placeId === PLACE_ID) || locations.find(l => /loan studio/i.test(l.title || ''));
        if (hit) { account = a.name; location = hit.name; break; }
      }
      if (!location) throw new Error('No profile with place ID ' + PLACE_ID + ' in accounts: ' + accounts.map(a => a.name).join(', '));
    }

    const all = []; let page = '', rating = 0, total = 0;
    for (let i = 0; i < MAX_PAGES; i++) {
      const d = await get(`https://mybusiness.googleapis.com/v4/${account}/${location}/reviews?pageSize=50&orderBy=updateTime%20desc${page ? '&pageToken=' + page : ''}`, token);
      rating = d.averageRating || rating; total = d.totalReviewCount || total;
      all.push(...(d.reviews || []));
      if (!(page = d.nextPageToken)) break;
    }
    const reviews = all
      .filter(r => r.starRating === 'FIVE' && r.comment && !r.reviewer?.isAnonymous)
      .map(r => ({ name: (r.reviewer?.displayName || 'Google user').trim(), text: clean(r.comment), date: (r.createTime || '').slice(0, 10), url: GOOGLE }))
      .filter(r => r.text);
    if (!reviews.length) throw new Error('No reviews came back');
    console.log(`reviews: ${reviews.length} from ${account}/${location}`);   // set these as GBP_ACCOUNT / GBP_LOCATION to skip the lookup
    return json({ rating: Math.round(rating * 10) / 10, total, saved: new Date().toISOString().slice(0, 10), source: 'google', reviews }, 200, 21600);
  } catch (e) {
    console.error('reviews:', e.message);
    return json({ status: 'Google reviews unavailable', reviews: [] }, 200, 300);
  }
};

export const config = { path: '/api/reviews' };
