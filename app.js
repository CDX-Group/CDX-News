const API_URL = "https://cdx-news-api.chamoddeshan52.workers.dev";
let currentLang = "si";
let currentCat = "all";
let allArticles = [];

document.getElementById("year").textContent = new Date().getFullYear();

function switchLang(lang) {
  currentLang = lang;
  document.getElementById("btn-si").classList.toggle("active", lang === "si");
  document.getElementById("btn-en").classList.toggle("active", lang === "en");

  if (lang === "si") {
    document.getElementById("top-story-label").textContent = "ප්‍රධාන පුවත";
    document.getElementById("latest-label").textContent = "නවතම පුවත්";
    document.getElementById("side-title").textContent = "CDX විශේෂ පුවත්";
    document.getElementById("promo-desc").textContent = "Digital, Media & Ventures එකම වහලක් යට.";
  } else {
    document.getElementById("top-story-label").textContent = "Top Story";
    document.getElementById("latest-label").textContent = "Latest Updates";
    document.getElementById("side-title").textContent = "CDX Highlights";
    document.getElementById("promo-desc").textContent = "Digital, Media & Ventures under one roof.";
  }

  loadNews();
}

function filterCat(cat, btn) {
  currentCat = cat;
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  renderNews();
}

function detectCategory(title, desc) {
  const t = `${title} ${desc}`.toLowerCase();
  if (/(cricket|ipl|match|sports|ක්‍රිකට්|තරග|ක්‍රීඩා)/.test(t)) return "sports";
  if (/(economy|market|rupee|tax|bank|ආර්ථික|බදු|රුපියල්|ව්‍යාපාර)/.test(t)) return "business";
  if (/(world|global|china|india|us|un|ලෝක|ජාත්‍යන්තර)/.test(t)) return "world";
  return "local";
}

function renderImageFrame(src, alt, isTop = false) {
  const cls = isTop ? "top-story-img" : "";
  const fallback = isTop
    ? "https://placehold.co/900x420/0f1a2d/22d3ee?text=CDX+NEWS"
    : "https://placehold.co/600x340/0f1a2d/22d3ee?text=CDX+NEWS";

  return `
    <div class="img-frame">
      <img
        class="${cls}"
        src="${escapeAttr(src)}"
        alt="${escapeAttr(alt)}"
        loading="lazy"
        onerror="this.src='${fallback}'"
      />
      <div class="cdx-img-mark">
        <img src="logo.png" alt="CDX" onerror="this.style.display='none'" />
        <span>CDX NEWS</span>
      </div>
    </div>
  `;
}

async function loadNews() {
  const status = document.getElementById("status");
  status.style.display = "block";
  status.textContent = currentLang === "si" ? "පුවත් පූරණය වෙමින් පවතී..." : "Loading latest news...";

  let articles = [];
  try {
    const res = await fetch(`${API_URL}?lang=${currentLang}`);
    if (res.ok) {
      const data = await res.json();
      articles = Array.isArray(data) ? data : (data.articles || []);
    }
  } catch {}

  if (articles.length === 0) {
    try {
      const localRes = await fetch(`./news-${currentLang}.json?t=${Date.now()}`);
      if (localRes.ok) {
        const localData = await localRes.json();
        articles = localData.articles || [];
      }
    } catch {}
  }

  allArticles = articles.map(a => {
    const text = a.caption || a.description || "";
    return {
      ...a,
      caption: text,
      description: text,
      category: a.category || detectCategory(a.title || "", text)
    };
  });

  renderNews();
}

function renderNews() {
  const q = (document.getElementById("search-input").value || "").trim().toLowerCase();
  const status = document.getElementById("status");
  const topBox = document.getElementById("top-story");
  const grid = document.getElementById("news-grid");
  const sideList = document.getElementById("side-list");

  const filtered = allArticles.filter(item => {
    const caption = item.caption || item.description || "";
    const matchCat = currentCat === "all" || item.category === currentCat;
    const matchQ = !q || `${item.title} ${caption}`.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  if (filtered.length === 0) {
    topBox.innerHTML = "";
    grid.innerHTML = "";
    sideList.innerHTML = "";
    status.style.display = "block";
    status.textContent = currentLang === "si" ? "පුවත් හමු නොවීය." : "No matching news found.";
    return;
  }

  status.style.display = "none";

  document.getElementById("ticker-text").textContent =
    filtered.slice(0, 4).map(x => x.title).join("  •  ");

  const lead = filtered[0];
  const leadCaption = lead.caption || lead.description || "";
  topBox.innerHTML = `
    <div class="top-story-body">
      <h1 class="top-story-title">${escapeHtml(lead.title || "")}</h1>
      <p class="top-story-desc">${escapeHtml(leadCaption)}</p>
      <small style="color:#f59e0b;">CDX News | ${escapeHtml(lead.date || "")}</small>
    </div>
    ${renderImageFrame(lead.image, lead.title || "", true)}
  `;

  sideList.innerHTML = filtered.slice(1, 8).map(item => `
    <div class="side-item">
      <span class="side-dot">●</span>${escapeHtml(item.title || "")}
    </div>
  `).join("");

  grid.innerHTML = filtered.slice(1).map(item => {
    const caption = item.caption || item.description || "";
    return `
      <article class="card">
        ${renderImageFrame(item.image, item.title || "", false)}
        <div class="card-body">
          <div class="card-meta">
            <span>CDX News</span>
            <span style="color:#94a3b8;">${escapeHtml(item.date || "")}</span>
          </div>
          <h2 class="card-title">${escapeHtml(item.title || "")}</h2>
          <p class="card-desc">${escapeHtml(caption)}</p>
        </div>
      </article>
    `;
  }).join("");
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function escapeAttr(text) {
  return String(text || "").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

loadNews();
