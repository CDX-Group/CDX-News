import fs from "node:fs";

const SOURCES = {
  si: [
    "https://hirunews.lk/",
    "https://hirunews.lk/sinhala/"
  ],
  en: [
    "https://hirunews.lk/english/"
  ]
};

function cleanHtml(s = "") {
  return s
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractBalancedBlock(html, startIndex) {
  const tagMatch = html.slice(startIndex).match(/^<([a-z0-9]+)/i);
  if (!tagMatch) return "";
  const tag = tagMatch[1];
  const openRe = new RegExp(`<${tag}\\b`, "gi");
  const closeRe = new RegExp(`</${tag}>`, "gi");

  let depth = 0;
  let pos = startIndex;

  while (pos < html.length) {
    openRe.lastIndex = pos;
    closeRe.lastIndex = pos;
    const openM = openRe.exec(html);
    const closeM = closeRe.exec(html);
    if (!closeM) break;

    if (openM && openM.index < closeM.index) {
      depth++;
      pos = openM.index + openM[0].length;
    } else {
      depth--;
      pos = closeM.index + closeM[0].length;
      if (depth <= 0) {
        return html.slice(startIndex, pos);
      }
    }
  }
  return html.slice(startIndex, startIndex + 4000);
}

function parseHiruHtml(html, lang) {
  const articles = [];
  const seen = new Set();

  // 1. Featured cards (<a class="card-featured" ...>)
  const featuredRe = /<a[^>]*class=["'][^"']*card-featured[^"']*["'][^>]*>/gi;
  let m;
  while ((m = featuredRe.exec(html)) !== null && articles.length < 30) {
    const block = extractBalancedBlock(html, m.index);
    const hrefMatch = m[0].match(/href=["']([^"']+)["']/i);
    const titleMatch = block.match(/<div[^>]*class=["'][^"']*card-title-featured[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    const descMatch = block.match(/<div[^>]*class=["'][^"']*description[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    const imgMatch = block.match(/<img[^>]*src=["']([^"']+)["']/i);

    const title = cleanHtml(titleMatch?.[1] || "");
    if (!title || seen.has(title)) continue;
    seen.add(title);

    const desc = cleanHtml(descMatch?.[1] || "");
    const image = imgMatch?.[1] || "https://placehold.co/900x420/0f1a2d/22d3ee?text=CDX+NEWS";

    articles.push({
      title,
      description: desc || (lang === "si" ? "වැඩි විස්තර සඳහා ක්ලික් කරන්න." : "Click to read more."),
      image,
      link: hrefMatch?.[1] || "#",
      date: lang === "si" ? "දැන්" : "Just now",
      timestamp: Date.now() - articles.length * 1000
    });
  }

  // 2. Additional CDN news images + nearby titles (slider / tv-news cards)
  const cardRe = /<(?:a|div)[^>]*class=["'][^"']*(?:card|news-card|slide)[^"']*["'][^>]*>/gi;
  while ((m = cardRe.exec(html)) !== null && articles.length < 36) {
    const block = extractBalancedBlock(html, m.index);
    const imgMatch = block.match(/<img[^>]*src=["'](https:\/\/cdn\.hirunews\.lk\/[^"']+)["'][^>]*alt=["']([^"']*)["']/i)
      || block.match(/<img[^>]*alt=["']([^"']*)["'][^>]*src=["'](https:\/\/cdn\.hirunews\.lk\/[^"']+)["']/i);
    if (!imgMatch) continue;

    const image = imgMatch[1].startsWith("http") ? imgMatch[1] : imgMatch[2];
    const altTitle = cleanHtml(imgMatch[1].startsWith("http") ? imgMatch[2] : imgMatch[1]);
    const titleMatch = block.match(/<(?:h[1-6]|div)[^>]*class=["'][^"']*title[^"']*["'][^>]*>([\s\S]*?)<\/(?:h[1-6]|div)>/i);
    const title = cleanHtml(titleMatch?.[1] || altTitle);

    if (!title || seen.has(title)) continue;
    seen.add(title);

    const descMatch = block.match(/<div[^>]*class=["'][^"']*description[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    const desc = cleanHtml(descMatch?.[1] || "");

    articles.push({
      title,
      description: desc || (lang === "si" ? "නවතම CDX News පුවත." : "Latest CDX News update."),
      image,
      link: "#",
      date: lang === "si" ? "දැන්" : "Just now",
      timestamp: Date.now() - articles.length * 1000
    });
  }

  return articles;
}

async function fetchLang(lang) {
  const combined = [];
  const seen = new Set();

  for (const url of SOURCES[lang] || []) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "si-LK,si;q=0.9,en-US;q=0.8,en;q=0.7"
        }
      });
      if (!res.ok) {
        console.error(`HTTP ${res.status} for ${url}`);
        continue;
      }
      const html = await res.text();
      const parsed = parseHiruHtml(html, lang);
      for (const item of parsed) {
        if (seen.has(item.title)) continue;
        seen.add(item.title);
        combined.push(item);
      }
    } catch (e) {
      console.error(`Fetch error for ${url}:`, e.message);
    }
  }

  return combined.slice(0, 28);
}

for (const lang of ["si", "en"]) {
  const articles = await fetchLang(lang);
  console.log(`${lang}: ${articles.length} articles`);
  fs.writeFileSync(`news-${lang}.json`, JSON.stringify({ lang, articles }, null, 2));
}
