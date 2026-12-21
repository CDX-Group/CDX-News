import fs from "node:fs";

const FEEDS = {
  si: [
    "https://news.google.com/rss/search?q=%E0%B7%81%E0%B7%8A%E0%B6%BB%E0%B7%93+%E0%B6%BD%E0%B6%82%E0%B6%9A%E0%B7%8F+%E0%B6%B4%E0%B7%94%E0%B7%80%E0%B6%AD%E0%B7%8A&hl=si&gl=LK&ceid=LK:si",
    "https://news.google.com/rss?hl=si&gl=LK&ceid=LK:si"
  ],
  en: [
    "https://news.google.com/rss?hl=en-LK&gl=LK&ceid=LK:en",
    "https://news.google.com/rss/search?q=Sri+Lanka+news&hl=en-LK&gl=LK&ceid=LK:en"
  ]
};

function extractTag(xml, tag) {
  const re = new RegExp(
    `<${tag}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${tag}>|<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`,
    "i"
  );
  const m = xml.match(re);
  return m ? (m[1] || m[2] || "").trim() : "";
}

function cleanHtml(s) {
  return s
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchLang(lang) {
  const articles = [];
  const seen = new Set();

  for (const url of FEEDS[lang]) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          "Accept": "application/rss+xml, application/xml, text/xml, */*"
        }
      });
      if (!res.ok) continue;

      const xml = await res.text();
      const items = xml.match(/<item[\s\S]*?<\/item>/gi) || [];

      for (const item of items.slice(0, 20)) {
        const title = cleanHtml(extractTag(item, "title"));
        if (!title) continue;
        const key = title.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);

        const desc = cleanHtml(extractTag(item, "description"));
        const pubDate = extractTag(item, "pubDate");
        const parsed = pubDate ? Date.parse(pubDate) : NaN;

        articles.push({
          title,
          description: desc
            ? desc.slice(0, 190) + (desc.length > 190 ? "..." : "")
            : (lang === "si" ? "වැඩි විස්තර සඳහා ක්ලික් කරන්න." : "Click to read more."),
          image: "https://placehold.co/600x340/0f172a/22d3ee?text=CDX+NEWS",
          date: Number.isNaN(parsed)
            ? (lang === "si" ? "දැන්" : "Just now")
            : new Date(parsed).toLocaleString(lang === "si" ? "si-LK" : "en-US"),
          timestamp: Number.isNaN(parsed) ? Date.now() : parsed
        });
      }
    } catch {
      // continue to next feed
    }
  }

  articles.sort((a, b) => b.timestamp - a.timestamp);
  return articles.slice(0, 24);
}

for (const lang of ["si", "en"]) {
  const data = await fetchLang(lang);
  fs.writeFileSync(`news-${lang}.json`, JSON.stringify({ lang, articles: data }, null, 2));
}
