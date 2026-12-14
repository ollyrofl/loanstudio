// Refreshes /reviews-fallback.json, the saved Google reviews shown when the live Elfsight widget can't load.
// Run: node scripts/refresh-reviews.cjs   (needs Playwright: npx playwright install chromium, or PLAYWRIGHT_CHROME=/path/to/chrome)
// It opens a live page with the widget and keeps the 5-star reviews with text that the widget loads (about the newest 100).
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const PAGE = 'https://loanstudio.com.au/services/construction-loan-brokers/';

(async () => {
  const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROME ? { executablePath: process.env.PLAYWRIGHT_CHROME } : {});
  const page = await browser.newPage();
  const got = {};
  page.on('response', async r => { const m = r.url().match(/elfsight\.com\/data\/(reviews|sources)/); if (m) try { got[m[1]] = await r.json(); } catch {} });
  await page.goto(PAGE);
  await page.locator('[class*="elfsight-app"]').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(8000);
  await browser.close();
  const src = got.sources?.result?.data?.[0], list = got.reviews?.result?.data;
  if (!src || !list?.length) { console.error('No reviews loaded; the file was left as it was.'); process.exit(1); }
  const out = {
    rating: src.rating, total: src.reviews_number, saved: new Date().toISOString().slice(0, 10),
    reviews: list.filter(r => r.rating === 5 && r.text?.trim()).map(r => ({
      name: r.reviewer_name.trim(), text: r.text.trim(), date: new Date(r.published_at * 1000).toISOString().slice(0, 10), url: r.url,
    })),
  };
  fs.writeFileSync(path.join(__dirname, '..', 'reviews-fallback.json'), JSON.stringify(out, null, 1));
  console.log(`Saved ${out.reviews.length} reviews (${out.rating} from ${out.total}).`);
})();
