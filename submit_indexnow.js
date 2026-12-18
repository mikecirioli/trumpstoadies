#!/usr/bin/env node
/**
 * submit_indexnow.js
 * Submits trumpstoadies.com URLs to search engines via the IndexNow protocol.
 * Supported by: Microsoft Bing, Yandex, Seznam, Naver.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const HOST = 'trumpstoadies.com';
const INDEXNOW_KEY = 'e805af2ec3dcaf420ad20659cce66847';
const KEY_LOCATION = `https://${HOST}/${INDEXNOW_KEY}.txt`;

const ENDPOINTS = [
  'https://api.indexnow.org/indexnow',
  'https://www.bing.com/indexnow',
];

const CORE_URLS = [
  `https://${HOST}/`,
  `https://${HOST}/rankings/`,
  `https://${HOST}/feed/`,
  `https://${HOST}/people/`,
  `https://${HOST}/issues/`,
  `https://${HOST}/lies/`,
  `https://${HOST}/about/`,
];

function extractSitemapUrls() {
  const sitemapPath = path.join(__dirname, 'dist', 'sitemap-0.xml');
  if (!fs.existsSync(sitemapPath)) {
    console.log('Sitemap file not found at dist/sitemap-0.xml. Using core URLs.');
    return CORE_URLS;
  }

  const xml = fs.readFileSync(sitemapPath, 'utf8');
  const matches = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  if (matches.length === 0) {
    return CORE_URLS;
  }

  console.log(`Extracted ${matches.length} URLs from dist/sitemap-0.xml.`);
  return matches;
}

async function submitToIndexNow(endpoint, urls) {
  console.log(`Submitting ${urls.length} URLs to ${endpoint}...`);

  const payload = {
    host: HOST,
    key: INDEXNOW_KEY,
    keyLocation: KEY_LOCATION,
    urlList: urls.slice(0, 10000), // IndexNow limit per batch
  };

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify(payload),
    });

    const status = response.status;
    let text = '';
    try {
      text = await response.text();
    } catch (_) {}

    if (status === 200) {
      console.log(`✓ ${endpoint}: HTTP 200 OK (URLs successfully submitted and key validated)`);
    } else if (status === 202) {
      console.log(`✓ ${endpoint}: HTTP 202 Accepted (URLs received, key validation queued)`);
    } else {
      console.warn(`⚠ ${endpoint}: HTTP ${status} - ${text || response.statusText}`);
    }
  } catch (err) {
    console.error(`✗ ${endpoint}: Failed to connect - ${err.message}`);
  }
}

async function main() {
  console.log('=== IndexNow Search Engine Submission ===');
  console.log(`Host: ${HOST}`);
  console.log(`Key:  ${INDEXNOW_KEY}`);
  console.log(`Location: ${KEY_LOCATION}\n`);

  const urls = extractSitemapUrls();

  for (const endpoint of ENDPOINTS) {
    await submitToIndexNow(endpoint, urls);
  }

  console.log('\nSubmission complete. Note: IndexNow crawlers will verify the key at');
  console.log(`${KEY_LOCATION} before indexing.`);
}

main();
