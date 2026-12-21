import fs from "node:fs";
import path from "node:path";

const OUT_DIR = "assets/news";
fs.mkdirSync(OUT_DIR, { recursive: true });

const API_URL = process.env.WATERMARK_API_URL || ""; // Optional external API
const API_KEY = process.env.WATERMARK_API_KEY || "";

function makeBrandedSvg(title, lang, idx) {
  const safeTitle = String(title || "CDX NEWS")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .slice(0, 90);

  const label = lang === "si" ? "CDX පුවත්" : "CDX BREAKING";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="420" viewBox="0 0 900 420">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#070d18"/>
      <stop offset="100%" stop-color="#132542"/>
    </linearGradient>
  </defs>
  <rect width="900" height="420" fill="url(#bg)"/>
  <rect x="0" y="0" width="900" height="6" fill="#dc2626"/>
  <rect x="44" y="42" width="160" height="34" rx="6" fill="#f59e0b"/>
  <text x="124" y="65" font-family="sans-serif" font-size="16" font-weight="800" fill="#070d18" text-anchor="middle">${label}</text>
  <text x="44" y="165" font-family="Noto Sans Sinhala, Inter, sans-serif" font-size="34" font-weight="700" fill="#f8fafc">${safeTitle}</text>
  <text x="44" y="376" font-family="Inter, sans-serif" font-size="18" font-weight="700" fill="#22d3ee">CDX NEWS • ${lang.toUpperCase()} #${idx + 1}</text>
</svg>`;
}

async function tryExternalClean(imageUrl, outPath) {
  if (!API_URL || !API_KEY) return false;
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ image_url: imageUrl })
    });
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1000) return false;
    fs.writeFileSync(outPath, buf);
    return true;
  } catch {
    return false;
  }
}

for (const lang of ["si", "en"]) {
  const jsonPath = `news-${lang}.json`;
  if (!fs.existsSync(jsonPath)) continue;

  const data = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  const articles = data.articles || [];

  for (let i = 0; i < articles.length; i++) {
    const item = articles[i];
    const jpgPath = path.join(OUT_DIR, `${lang}_${i}.jpg`);
    const svgPath = path.join(OUT_DIR, `${lang}_${i}.svg`);

    const cleaned = await tryExternalClean(item.image, jpgPath);
    if (cleaned) {
      item.image = `./${jpgPath}`;
    } else {
      fs.writeFileSync(svgPath, makeBrandedSvg(item.title, lang, i), "utf8");
      item.image = `./${svgPath}`;
    }
  }

  fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2), "utf8");
}
