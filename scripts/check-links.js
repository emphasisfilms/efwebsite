#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { ROOT } = require('./lib');

const pages = [];
function walk(dir) {
  fs.readdirSync(dir).forEach((name) => {
    if (name === 'node_modules' || name === '.git' || name === 'content' || name === 'scripts') return;
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) walk(full);
    else if (name.endsWith('.html')) pages.push(full);
  });
}
walk(ROOT);

const errors = [];
const hrefRe = /(?:href|src)=["']([^"']+)["']/g;

pages.forEach((file) => {
  const html = fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const relPage = path.relative(ROOT, file);
  let match;
  while ((match = hrefRe.exec(html))) {
    const raw = match[1];
    if (
      !raw ||
      raw.startsWith('http://') ||
      raw.startsWith('https://') ||
      raw.startsWith('mailto:') ||
      raw.startsWith('tel:') ||
      raw.startsWith('#') ||
      raw.startsWith('data:')
    ) {
      continue;
    }
    const clean = raw.split('#')[0].split('?')[0];
    if (!clean) continue;
    const target = path.resolve(path.dirname(file), clean);
    if (!fs.existsSync(target)) {
      errors.push(`${relPage} -> ${raw}`);
    }
  }
});

const required = [
  'work.html',
  'press.html',
  'index.html',
  'services/live-streaming.html',
  'services/concert-films.html',
  'services/touring-video.html',
  'services/steadicam.html'
];
required.forEach((rel) => {
  if (!fs.existsSync(path.join(ROOT, rel))) errors.push(`missing required URL file ${rel}`);
});

if (errors.length) {
  console.error(`Link check failed (${errors.length}):`);
  errors.forEach((line) => console.error(`  - ${line}`));
  process.exit(1);
}

console.log(`Checked internal links on ${pages.length} HTML page(s).`);
