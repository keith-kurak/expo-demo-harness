// A small GitHub REST client for the demo scripts. It uses GITHUB_TOKEN from
// the EAS environment (or your shell) and the repository of the run.

const token = process.env.GITHUB_TOKEN;
const rawRepository = process.env.GITHUB_REPOSITORY ?? '';
const owner = process.env.GITHUB_REPOSITORY_OWNER ?? '';

// A manual `eas workflow:run` without --ref has no GitHub context. Fall back
// to the repository in package.json.
import { readFileSync } from 'node:fs';
const packageRepository = (() => {
  try {
    const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
    return String(pkg.repository ?? '').replace(/^github:/, '');
  } catch {
    return '';
  }
})();

export const repository =
  (rawRepository.includes('/') || !owner ? rawRepository : `${owner}/${rawRepository}`) || packageRepository;

export function assertConfig() {
  const missing = [];
  if (!token) missing.push('GITHUB_TOKEN (EAS environment variable)');
  if (!repository) missing.push('GITHUB_REPOSITORY (link the Expo project to GitHub)');
  if (missing.length) throw new Error(`Missing: ${missing.join(', ')}`);
}

export async function gh(method, path, body, { allow404 = false } = {}) {
  const url = path.startsWith('http') ? path : `https://api.github.com${path.replace('{repo}', `/repos/${repository}`)}`;
  const response = await fetch(url, {
    method,
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'expo-demo-harness',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (allow404 && response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`GitHub returned ${response.status} for ${method} ${path}: ${await response.text()}`);
  }
  return response.status === 204 ? null : response.json();
}

export async function ensureLabels(labels) {
  for (const label of labels) {
    const existing = await gh('GET', `{repo}/labels/${encodeURIComponent(label.name)}`, null, { allow404: true });
    if (!existing) {
      await gh('POST', '{repo}/labels', label);
      console.log(`Created label ${label.name}`);
    }
  }
}

export const today = () => new Date().toISOString().slice(0, 10);
