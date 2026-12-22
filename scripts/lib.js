'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SHOWS_DIR = path.join(ROOT, 'content', 'shows');
const SITE = 'https://www.emphasisfilms.com';
const CSS_VERSION = '6';

const TYPE_LABELS = {
  'live-stream': 'Live stream',
  'concert-film': 'Concert film',
  'touring-imag': 'Touring / IMAG',
  steadicam: 'Steadicam'
};

const ALLOWED_TYPES = Object.keys(TYPE_LABELS);

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function listShowFiles() {
  if (!fs.existsSync(SHOWS_DIR)) return [];
  return fs
    .readdirSync(SHOWS_DIR)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => path.join(SHOWS_DIR, name));
}

function loadShows() {
  return listShowFiles().map((file) => {
    const data = readJson(file);
    data.__file = path.relative(ROOT, file);
    return data;
  });
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function asArray(value) {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(value) {
  return escapeHtml(value);
}

function parseShowDate(value) {
  if (!isNonEmptyString(value)) return null;
  const raw = value.trim();
  let match = raw.match(/^(\d{4})$/);
  if (match) {
    return { raw, year: Number(match[1]), month: 1, day: 1, precision: 'year' };
  }
  match = raw.match(/^(\d{4})-(\d{2})$/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (month < 1 || month > 12) return { error: `invalid month in ${raw}` };
    const day = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return { raw, year, month, day, precision: 'month' };
  }
  match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (
      dt.getUTCFullYear() !== year ||
      dt.getUTCMonth() !== month - 1 ||
      dt.getUTCDate() !== day
    ) {
      return { error: `invalid calendar date ${raw}` };
    }
    return { raw, year, month, day, precision: 'day' };
  }
  return { error: `unrecognized date "${raw}" (use YYYY, YYYY-MM, or YYYY-MM-DD)` };
}

function dateSortValue(show) {
  const source = show.showDateEnd || show.showDate;
  const end = parseShowDate(source);
  if (!end || end.error) return null;
  if (end.precision === 'year') {
    // Year-only dates sort after specific dates in the same year.
    return end.year * 10000 + 1 * 100 + 1;
  }
  return end.year * 10000 + end.month * 100 + end.day;
}

function yearOf(show) {
  const years = yearsOf(show);
  return years.length ? years[years.length - 1] : null;
}

function yearsOf(show) {
  const start = parseShowDate(show.showDate);
  const end = parseShowDate(show.showDateEnd || show.showDate);
  if ((!start || start.error) && (!end || end.error)) return [];
  const from = start && !start.error ? start.year : end.year;
  const to = end && !end.error ? end.year : from;
  const years = [];
  for (let year = from; year <= to; year += 1) years.push(year);
  return years;
}

function publishedShows(shows) {
  return shows.filter((show) => show.draft !== true);
}

function sortShows(shows) {
  return [...shows].sort((a, b) => {
    const da = dateSortValue(a);
    const db = dateSortValue(b);
    if (da != null && db != null && da !== db) return db - da;
    if (da != null && db == null) return -1;
    if (da == null && db != null) return 1;
    const oa = Number.isFinite(a.order) ? a.order : 9999;
    const ob = Number.isFinite(b.order) ? b.order : 9999;
    if (oa !== ob) return oa - ob;
    return String(a.artist).localeCompare(String(b.artist));
  });
}

function caseStudyShows(shows) {
  return sortShows(publishedShows(shows).filter((show) => show.caseStudy === true));
}

function youtubeId(url) {
  if (!isNonEmptyString(url)) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      return parsed.pathname.split('/').filter(Boolean)[0] || null;
    }
    if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'm.youtube.com') {
      if (parsed.searchParams.get('v')) return parsed.searchParams.get('v');
      const parts = parsed.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'live' || parts[0] === 'shorts') && parts[1]) {
        return parts[1];
      }
    }
  } catch (err) {
    return null;
  }
  return null;
}

function embedUrlFor(show) {
  if (show.embed && isNonEmptyString(show.embed.url)) {
    const id = youtubeId(show.embed.url);
    if (id) return `https://www.youtube-nocookie.com/embed/${id}`;
    return show.embed.url.trim();
  }
  if (show.watch && isNonEmptyString(show.watch.embedUrl)) return show.watch.embedUrl.trim();
  const id = youtubeId(show.watch && show.watch.url);
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}

function embedTitleFor(show) {
  if (show.embed && isNonEmptyString(show.embed.title)) return show.embed.title.trim();
  if (show.watch && isNonEmptyString(show.watch.label)) return show.watch.label.trim();
  return `Watch ${show.artist}`;
}

function heroEmbedHtml(show) {
  if (!show.embed || !isNonEmptyString(show.embed.url)) return '';
  const src = embedUrlFor({ embed: show.embed });
  if (!src) return '';
  return `    <header class="case-hero case-hero-embed">
        <div class="case-embed">
            <iframe src="${escapeAttr(src)}" title="${escapeAttr(embedTitleFor(show))}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
        </div>
    </header>`;
}

function publicPath(rel) {
  return String(rel || '').replace(/^\.\//, '');
}

function absUrl(rel) {
  const clean = publicPath(rel).replace(/^\//, '');
  return `${SITE}/${clean}`;
}

function imageExists(rel) {
  if (!isNonEmptyString(rel)) return false;
  return fs.existsSync(path.join(ROOT, publicPath(rel)));
}

function cardImage(show) {
  if (show.hero && imageExists(show.hero)) return publicPath(show.hero);
  return null;
}

function derivedCard(rel) {
  if (!rel) return null;
  const base = path.basename(rel, path.extname(rel));
  const derived = `assets/images/derived/${base}-960.jpg`;
  return imageExists(derived) ? derived : publicPath(rel);
}

function navHtml(prefix, workHref) {
  return `    <nav class="nav">
        <div class="nav-container">
            <a href="${prefix}index.html" class="logo"><img src="${prefix}assets/images/logo.png" alt="Emphasis Films"></a>
            <ul class="nav-links">
                <li><a href="${prefix}index.html#services">Services</a></li>
                <li><a href="${prefix}index.html#systems">Systems</a></li>
                <li><a href="${workHref}">Work</a></li>
                <li><a href="${prefix}index.html#clients">Clients</a></li>
                <li><a href="${prefix}press.html">Press</a></li>
                <li><a href="${prefix}index.html#about">About</a></li>
                <li><a href="${prefix}index.html#contact">Contact</a></li>
            </ul>
            <button class="nav-toggle" aria-label="Toggle menu">
                <span></span>
                <span></span>
                <span></span>
            </button>
        </div>
    </nav>`;
}

function footerHtml() {
  return `    <footer class="footer">
        <div class="container">
            <p>&copy; 2026 Emphasis Films. All rights reserved. <span class="footer-sep">&middot;</span> <a href="https://app.emphasisfilms.com" target="_blank" rel="noopener noreferrer" class="footer-link">Crew &amp; Client Portal</a></p>
        </div>
    </footer>`;
}

function headHtml({ title, description, canonical, ogImage, prefix, jsonLd, extraHead }) {
  const image = ogImage || `${SITE}/assets/images/hero-poster.jpg`;
  const ld = jsonLd
    ? `    <script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 2)}\n    </script>\n`
    : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeAttr(description)}">
    <link rel="canonical" href="${escapeAttr(canonical)}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Emphasis Films">
    <meta property="og:title" content="${escapeAttr(title)}">
    <meta property="og:description" content="${escapeAttr(description)}">
    <meta property="og:url" content="${escapeAttr(canonical)}">
    <meta property="og:image" content="${escapeAttr(image)}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${escapeAttr(title)}">
    <meta name="twitter:description" content="${escapeAttr(description)}">
    <link rel="icon" type="image/png" sizes="32x32" href="${prefix}assets/images/favicon-32.png">
    <link rel="apple-touch-icon" href="${prefix}assets/images/apple-touch-icon.png">
    <link rel="stylesheet" href="${prefix}css/style.css?v=${CSS_VERSION}">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Libre+Franklin:wght@300;400;500;600;700&display=swap" rel="stylesheet">
${ld}${extraHead || ''}</head>`;
}

function serviceHref(show, prefix) {
  const types = asArray(show.types);
  if (types.includes('steadicam')) return `${prefix}services/steadicam.html#work`;
  if (types.includes('touring-imag')) return `${prefix}services/touring-video.html`;
  if (types.includes('live-stream')) return `${prefix}services/live-streaming.html#work`;
  if (types.includes('concert-film')) return `${prefix}services/concert-films.html#work`;
  return `${prefix}work.html`;
}

function serviceLabel(show) {
  const types = asArray(show.types);
  if (types.includes('steadicam')) return 'Steadicam';
  if (types.includes('touring-imag')) return 'Touring video';
  if (types.includes('live-stream')) return 'Live streaming';
  if (types.includes('concert-film')) return 'Concert films';
  return 'Work';
}

function placeName(show) {
  return show.venue || asArray(show.venues)[0] || show.city || '';
}

function seoTitleFor(show) {
  if (isNonEmptyString(show.seoTitle)) return show.seoTitle.trim();
  const kind = show.cardType || asArray(show.services)[0] || 'production';
  const place = placeName(show);
  return `${show.artist} ${kind}${place ? ` at ${place}` : ''} | Emphasis Films`;
}

function seoDescriptionFor(show) {
  if (isNonEmptyString(show.seoDescription)) return show.seoDescription.trim();
  const kind = (show.cardType || asArray(show.services)[0] || 'production').toLowerCase();
  const place = [placeName(show), show.city].filter(isNonEmptyString).filter((item, i, all) => all.indexOf(item) === i).join(', ');
  const lead = `${show.artist} ${kind}${place ? ` at ${place}` : ''}.`;
  const extra = isNonEmptyString(show.roleSummary) ? ` ${show.roleSummary}` : '';
  const text = `${lead}${extra}`.replace(/\s+/g, ' ').trim();
  if (text.length <= 158) return text;
  return `${text.slice(0, 155).replace(/\s+\S*$/, '')}.`;
}

function venueKey(show) {
  return placeName(show).toLowerCase();
}

function relatedShows(show, shows) {
  const others = shows.filter((item) => item.slug !== show.slug && item.caseStudy);
  const scored = others.map((item) => {
    let score = 0;
    if (venueKey(item) && venueKey(item) === venueKey(show)) score += 2;
    const shared = asArray(item.types).filter((type) => asArray(show.types).includes(type));
    if (shared.length) score += 1;
    return { item, score };
  }).filter((row) => row.score > 0);
  scored.sort((a, b) => b.score - a.score || String(a.item.artist).localeCompare(String(b.item.artist)));
  return scored.slice(0, 3).map((row) => row.item);
}

function workCardHtml(show, prefix) {
  const img = cardImage(show);
  const cardSrc = img ? derivedCard(img) : null;
  const alt = show.heroAlt || show.artist;
  const venue = show.cardVenue || [show.venue, show.city].filter(isNonEmptyString).join(' · ');
  const venueFilter = venueKey(show);
  const typeLabel = show.cardType || asArray(show.services).join(' & ');
  const dateLabel = show.showDateLabel || '';
  const types = asArray(show.types).join(' ');
  const years = yearsOf(show);
  const href = show.caseStudy
    ? `${prefix}shows/${show.slug}.html`
    : show.watch && isNonEmptyString(show.watch.url)
      ? show.watch.url
      : null;
  const external = href && /^https?:/i.test(href);
  const tag = href ? 'a' : 'div';
  const hrefAttr = href
    ? ` href="${escapeAttr(href)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}`
    : '';
  const lazy = show.__lazy ? ' loading="lazy"' : '';
  const media = cardSrc
    ? `<img src="${prefix}${escapeAttr(cardSrc)}" alt="${escapeAttr(alt)}"${lazy} width="960" height="540">`
    : `<div class="work-thumbnail-empty" aria-hidden="true"></div>`;
  const dateHtml = dateLabel
    ? `<span class="work-date">Show date: ${escapeHtml(dateLabel)}</span>`
    : '';

  return `                <${tag}${hrefAttr} class="work-item${cardSrc ? '' : ' work-item-noimage'}" data-types="${escapeAttr(types)}"${years.length ? ` data-years="${years.join(' ')}"` : ''}${venueFilter ? ` data-venue="${escapeAttr(venueFilter)}"` : ''}>
                    <div class="work-thumbnail">
                        ${media}
                    </div>
                    <div class="work-info">
                        <h3>${escapeHtml(show.cardTitle || show.artist)}</h3>
                        ${venue ? `<span class="work-venue">${escapeHtml(venue)}</span>` : ''}
                        ${dateHtml}
                    </div>
                    ${typeLabel ? `<span class="work-type">${escapeHtml(typeLabel)}</span>` : ''}
                </${tag}>`;
}

function replaceMarkedBlock(html, name, inner) {
  const start = `<!-- SHOWCASE_GRID:${name} -->`;
  const end = `<!-- /SHOWCASE_GRID:${name} -->`;
  const startAt = html.indexOf(start);
  const endAt = html.indexOf(end);
  if (startAt === -1 || endAt === -1 || endAt < startAt) {
    throw new Error(`Missing ${start} / ${end} markers`);
  }
  return (
    html.slice(0, startAt + start.length) +
    '\n' +
    inner +
    '\n                ' +
    html.slice(endAt)
  );
}

module.exports = {
  ROOT,
  SHOWS_DIR,
  SITE,
  CSS_VERSION,
  TYPE_LABELS,
  ALLOWED_TYPES,
  loadShows,
  listShowFiles,
  isNonEmptyString,
  asArray,
  escapeHtml,
  escapeAttr,
  parseShowDate,
  dateSortValue,
  yearOf,
  yearsOf,
  publishedShows,
  sortShows,
  caseStudyShows,
  youtubeId,
  embedUrlFor,
  embedTitleFor,
  heroEmbedHtml,
  seoTitleFor,
  seoDescriptionFor,
  relatedShows,
  serviceHref,
  serviceLabel,
  venueKey,
  publicPath,
  absUrl,
  imageExists,
  cardImage,
  derivedCard,
  navHtml,
  footerHtml,
  headHtml,
  workCardHtml,
  replaceMarkedBlock
};
