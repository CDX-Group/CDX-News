const API_URL = "https://cdx-news-api.chamoddeshan52.workers.dev";
let currentLang = "si";

document.getElementById("year").textContent = new Date().getFullYear();

function switchLang(lang) {
  currentLang = lang;
  document.getElementById("btn-si").classList.toggle("active", lang === "si");
  document.getElementById("btn-en").classList.toggle("active", lang === "en");

  if (lang === "si") {
    document.getElementById("page-title").textContent = "ශ්‍රී ලංකාවේ නවතම පුවත්";
    document.getElementById("page-subtitle").textContent = "විශ්වාසදායක, වේගවත් පුවත් සේවය — CDX News";
  } else {
    document.getElementById("page-title").textContent = "Latest News from Sri Lanka";
    document.getElementById("page-subtitle").textContent = "Fast & Reliable News Network — CDX News";
  }

  loadNews();
}

async function loadNews() {
  const grid = document.getElementById("news-grid");
  const status = document.getElementById("status");

  grid.innerHTML = "";
  status.style.display = "block";
  status.textContent = currentLang === "si" ? "පුවත් පූරණය වෙමින් පවතී..." : "Loading latest news...";

  try {
    let news = [];

    try {
      const res = await fetch(`${API_URL}?lang=${currentLang}`);
      if (res.ok) {
        const data = await res.json();
        news = Array.isArray(data) ? data : (data.articles || []);
      }
    } catch {
      // fallback below
    }

    if (news.length === 0) {
      const localRes = await fetch(`./news-${currentLang}.json?t=${Date.now()}`);
      if (localRes.ok) {
        const localData = await localRes.json();
        news = localData.articles || [];
      }
    }

    if (news.length === 0) {
      status.textContent = currentLang === "si" ? "දැනට පුවත් ලබාගත නොහැක." : "No news available right now.";
      return;
    }

    status.style.display = "none";

    grid.innerHTML = news.map(item => `
      <article class="card">
        <img
          src="${escapeAttr(item.image)}"
          alt="${escapeAttr(item.title)}"
          loading="lazy"
          onerror="this.src='https://placehold.co/600x340/0f172a/22d3ee?text=CDX+NEWS'"
        />
        <div class="card-body">
          <div class="card-meta">
            <span class="badge">CDX News</span>
            <span class="date">${escapeHtml(item.date || "")}</span>
          </div>
          <h2 class="card-title">${escapeHtml(item.title || "")}</h2>
          <p class="card-desc">${escapeHtml(item.description || "")}</p>
        </div>
      </article>
    `).join("");
  } catch (err) {
    status.textContent = currentLang === "si"
      ? `පුවත් ලබාගැනීමේදී දෝෂයක් ඇතිවිය (${err.message}).`
      : `Failed to load news (${err.message}).`;
  }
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
