// Reads each app's details from GitHub and writes src/data/apps.json for the page.
//
// For every app in apps.config.json it reads, in order of priority:
//   1. octocat.json at the root of the app's repo
//   2. the repo's description, topics and homepage
//   3. the `fallback` block in apps.config.json
//
// The app repos are private, so a token is needed: set GITHUB_TOKEN (or APPS_TOKEN)
// to a fine-grained token with read-only "Contents" and "Metadata" access to those repos.
// Without a token the build still works, using only the fallback data.

import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const outFile = path.join(root, 'src/data/apps.json');
const imageDir = path.join(root, 'public/apps');
const token = process.env.APPS_TOKEN || process.env.GITHUB_TOKEN || '';
const api = 'https://api.github.com';

const config = JSON.parse(await readFile(path.join(root, 'apps.config.json'), 'utf8'));

async function gh(urlPath, accept = 'application/vnd.github+json') {
  const res = await fetch(`${api}${urlPath}`, {
    headers: {
      Accept: accept,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'octocat-guru-landing',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub ${res.status} for ${urlPath}`);
  return res;
}

const rawAccept = 'application/vnd.github.raw+json';
const imageTypes = { '.png': 1, '.jpg': 1, '.jpeg': 1, '.webp': 1, '.gif': 1, '.svg': 1, '.avif': 1 };

// Copies an image out of a (possibly private) repo into public/apps so the page can serve it.
async function copyImage(repo, repoPath, slug) {
  const ext = path.extname(repoPath).toLowerCase();
  if (!imageTypes[ext]) throw new Error(`unsupported image type ${ext}`);
  const encoded = repoPath.replace(/^\.?\//, '').split('/').map(encodeURIComponent).join('/');
  const res = await gh(`/repos/${repo}/contents/${encoded}`, rawAccept);
  if (!res) throw new Error(`image not found: ${repoPath}`);
  await mkdir(imageDir, { recursive: true });
  const file = `${slug}${ext}`;
  await writeFile(path.join(imageDir, file), Buffer.from(await res.arrayBuffer()));
  return `/apps/${file}`;
}

async function loadApp(entry, index) {
  const slug = entry.repo.split('/')[1].toLowerCase().replace(/[^a-z0-9-]/g, '-');
  let repoInfo = {};
  let manifest = {};
  const problems = [];

  if (token) {
    try {
      const res = await gh(`/repos/${entry.repo}`);
      if (res) repoInfo = await res.json();
      else problems.push('repo not found or token has no access');
    } catch (e) {
      problems.push(e.message);
    }
    try {
      const res = await gh(`/repos/${entry.repo}/contents/octocat.json`, rawAccept);
      if (res) manifest = JSON.parse(await res.text());
      else problems.push('no octocat.json');
    } catch (e) {
      problems.push(`octocat.json: ${e.message}`);
    }
  }

  const fb = entry.fallback ?? {};
  const app = {
    slug,
    repo: entry.repo,
    name: manifest.name ?? fb.name ?? repoInfo.name ?? slug,
    tagline: manifest.tagline ?? fb.tagline ?? '',
    description: manifest.description ?? repoInfo.description ?? fb.description ?? `Explore ${fb.name ?? slug} at ${(entry.url ?? '').replace(/^https?:\/\//, '')}.`,
    url: manifest.url ?? entry.url ?? repoInfo.homepage ?? fb.url ?? '#',
    features: manifest.features ?? fb.features ?? [],
    audience: manifest.audience ?? fb.audience ?? '',
    icon: manifest.icon ?? fb.icon ?? '',
    tags: manifest.tags ?? (repoInfo.topics?.length ? repoInfo.topics : fb.tags ?? []),
    cta: manifest.cta ?? fb.cta ?? 'Open app',
    order: manifest.order ?? fb.order ?? index,
    hidden: manifest.hidden ?? fb.hidden ?? false,
    image: null,
  };

  const image = manifest.image ?? fb.image;
  if (image) {
    if (/^https:\/\//.test(image)) app.image = image;
    else if (token) {
      try {
        app.image = await copyImage(entry.repo, image, slug);
      } catch (e) {
        problems.push(`image: ${e.message}`);
      }
    }
  }

  const status = problems.length ? `fallback used (${problems.join('; ')})` : token ? 'ok' : 'no token, fallback only';
  console.log(`  ${entry.repo}: ${status}`);
  return app;
}

console.log(`Fetching ${config.apps.length} apps${token ? '' : ' (no GITHUB_TOKEN set)'}`);
await rm(imageDir, { recursive: true, force: true });
const apps = (await Promise.all(config.apps.map(loadApp)))
  .filter((a) => !a.hidden)
  .sort((a, b) => a.order - b.order);

await mkdir(path.dirname(outFile), { recursive: true });
await writeFile(outFile, JSON.stringify({ generatedAt: new Date().toISOString(), apps }, null, 2) + '\n');
console.log(`Wrote ${path.relative(root, outFile)}`);
