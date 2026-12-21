import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const SOURCE_URL = "https://esana.com.lk/news";
const OUT_DIR = "assets/news";
fs.mkdirSync(OUT_DIR, { recursive: true });

const PEXELS_KEY = process.env.PEXELS_API_KEY || "";
const UNSPLASH_KEY = process.env.UNSPLASH_ACCESS_KEY || "";

function cleanText(s = "") {
  return s.replace(/\s+/g, " ").trim();
}

function makeQueryFromTitle(title = "") {
  const lower = title.toLowerCase();
  if (/(police|court|arrest|murder|crime|පොලිස්|අධිකරණ|අත්අඩංගුව|ඝාතන)/.test(lower)) {
    return "sri lanka police courthouse";
  }
  if (/(rain|flood|weather|storm|cyclone|වැසි|ගංවතුර|කාලගුණ)/.test(lower)) {
    return "heavy rain storm clouds";
  }
  if (/(economy|port|tax|bank|rupee|market|ආර්ථික|බදු|වරාය|වෙළඳපොළ)/.test(lower)) {
    return "shipping port economy";
  }
  if (/(cricket|ipl|sport|match|ක්‍රිකට්|ක්‍රීඩා)/.test(lower)) {
    return "cricket stadium match";
  }
  if (/(health|hospital|cancer|doctor|සෞඛ්‍ය|රෝහල්|වෛද්‍ය)/.test(lower)) {
    return "hospital medical care";
  }
  return "sri lanka colombo city";
}

async function searchPexels(query) {
  if (!PEXELS_KEY) return "";
  try {
    const res = await fetch(
      `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=1&orientation=landscape`,
      { headers: { Authorization: PEXELS_KEY } }
    );
    if (!res.ok) return "";
    const json = await res.json();
    return json?.photos?.[0]?.src?.large || "";
  } catch {
    return "";
  }
}

async function searchUnsplash(query) {
  if (!UNSPLASH_KEY) return "";
  try {
    const res = await fetch(
      `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=1&orientation=landscape`,
      { headers: { Authorization: `Client-ID ${UNSPLASH_KEY}` } }
    );
    if (!res.ok) return "";
    const json = await res.json();
    return json?.results?.[0]?.urls?.regular || "";
  } catch {
    return "";
  }
}

async function searchWikimedia(query) {
  try {
    const url =
      `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6` +
      `&gsrsearch=${encodeURIComponent(query)}&gsrlimit=3&prop=imageinfo&iiprop=url&format=json&origin=*`;
    const res = await fetch(url);
    if (!res.ok) return "";
    const json = await res.json();
    const pages = Object.values(json?.query?.pages || {});
    for (const p of pages) {
      const imgUrl = p?.imageinfo?.[0]?.url || "";
      if (/\.(jpe?g|png|webp)$/i.test(imgUrl)) return imgUrl;
    }
    return "";
  } catch {
    return "";
  }
}

async function downloadImage(url, outFile) {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 CDXNewsBot/1.0" }
    });
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 4000) return false;
    fs.writeFileSync(outFile, buf);
    return true;
  } catch {
    return false;
  }
}

function makeCdxSvg(title, idx) {
  const safe = String(title || "CDX NEWS")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .slice(0, 85);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="420" viewBox="0 0 900 420">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#070d18"/>
      <stop offset="100%" stop-color="#142644"/>
    </linearGradient>
  </defs>
  <rect width="900" height="420" fill="url(#g)"/>
  <rect x="0" y="0" width="900" height="6" fill="#dc2626"/>
  <rect x="44" y="40" width="140" height="32" rx="6" fill="#f59e0b"/>
  <text x="114" y="62" font-family="sans-serif" font-size="15" font-weight="800" fill="#070d18" text-anchor="middle">CDX NEWS</text>
  <text x="44" y="168" font-family="Noto Sans Sinhala, Inter, sans-serif" font-size="32" font-weight="700" fill="#f8fafc">${safe}</text>
  <text x="44" y="378" font-family="Inter, sans-serif" font-size="17" font-weight="700" fill="#22d3ee">CDX NEWS • #${idx + 1}</text>
</svg>`;
}

async function scrapeEsana() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
  });

  try {
    await page.goto(SOURCE_URL, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForTimeout(3000);

    return await page.evaluate(() => {
      const clean = (s = "") => s.replace(/\s+/g, " ").trim();
      const seen = new Set();
      const items = [];

      const candidates = document.querySelectorAll(
        "article, .news-card, .post-card, .card, a[href*='/news/']"
      );

      for (const el of candidates) {
        const heading =
          el.querySelector("h1, h2, h3, h4, .title, .news-title") ||
          (el.tagName === "A" ? el : null);
        const title = clean(heading?.innerText || "");
        if (!title || title.length < 12 || seen.has(title)) continue;
        seen.add(title);

        const descEl = el.querySelector("p, .description, .excerpt, .caption, .summary");
        const caption = clean(descEl?.innerText || "");
        const link = el.tagName === "A" ? el.href : el.querySelector("a")?.href || "#";

        items.push({
          title,
          caption: caption || "වැඩි විස්තර සඳහා ක්ලික් කරන්න.",
          link
        });

        if (items.length >= 20) break;
      }

      return items;
    });
  } finally {
    await browser.close();
  }
}

const rawItems = await scrapeEsana();
console.log(`Scraped from Esana: ${rawItems.length}`);

const articles = [];
for (let i = 0; i < rawItems.length; i++) {
  const item = rawItems[i];
  const query = makeQueryFromTitle(item.title);

  const imgUrl =
    (await searchPexels(query)) ||
    (await searchUnsplash(query)) ||
    (await searchWikimedia(query));

  const jpgPath = path.join(OUT_DIR, `esana_${i}.jpg`);
  const svgPath = path.join(OUT_DIR, `esana_${i}.svg`);

  let finalImage = `./${svgPath}`;
  if (imgUrl && (await downloadImage(imgUrl, jpgPath))) {
    finalImage = `./${jpgPath}`;
  } else {
    fs.writeFileSync(svgPath, makeCdxSvg(item.title, i), "utf8");
  }

  articles.push({
    title: item.title,
    description: item.caption,
    caption: item.caption,
    image: finalImage,
    link: item.link,
    date: new Date().toLocaleString("si-LK"),
    timestamp: Date.now() - i * 1000
  });
}

if (articles.length > 0) {
  fs.writeFileSync("news-si.json", JSON.stringify({ lang: "si", articles }, null, 2));
}
