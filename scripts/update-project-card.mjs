#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const targetFile = path.resolve(process.env.PORTFOLIO_DATA_FILE || 'js/projects-data.js');

const repoName = (process.env.PROJECT_REPO_NAME || 'online-shopping-management-system').trim();
const title = (process.env.PROJECT_TITLE || 'Online Shopping Management System | Java Full Stack & DevOps CI/CD').trim();
const githubUrl = (process.env.PROJECT_GITHUB_URL || `https://github.com/suryatejayadav8/${repoName}`).trim();
const liveUrl = (process.env.PROJECT_LIVE_URL || '').trim();
const description = (
  process.env.PROJECT_DESCRIPTION ||
  'A full-stack e-commerce application featuring secure 6-digit email OTP authentication, product management, shopping cart, COD checkout, order tracking, admin dashboard, and an automated DevOps CI/CD pipeline.'
).trim();

function assertValidUrl(value, name, required) {
  if (!value) {
    if (required) throw new Error(`${name} is required.`);
    return;
  }
  const parsed = new URL(value);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`${name} must use http or https protocol.`);
  }
}

if (!repoName || !title) {
  throw new Error('PROJECT_REPO_NAME and PROJECT_TITLE must be non-empty.');
}
assertValidUrl(githubUrl, 'PROJECT_GITHUB_URL', true);
assertValidUrl(liveUrl, 'PROJECT_LIVE_URL', true);

const rawContent = fs.readFileSync(targetFile, 'utf8');
const headerMatch = rawContent.match(/^(\/\*\*[\s\S]*?\*\/\s*)/);
const headerComment = headerMatch ? headerMatch[1] : '';

const sandbox = { window: {} };
vm.runInNewContext(rawContent, sandbox);

const data = sandbox.window.PORTFOLIO_DATA;
if (!data || !Array.isArray(data.projects)) {
  throw new Error('Could not parse window.PORTFOLIO_DATA.projects from js/projects-data.js');
}

const projectEntry = {
  repoName,
  title,
  category: 'DevOps & CI/CD',
  categories: ['DevOps & CI/CD', 'Full Stack', 'Java', 'Database'],
  status: 'Complete Project',
  thumbnail: 'assets/thumbs/online-shopping-preview.svg',
  thumbnailAlt:
    'Online Shopping Management System storefront preview with Email OTP login, catalog, cart, and Jenkins CI/CD status',
  shortDescription: description,
  architectureNote:
    'React + Vite + Tailwind CSS frontend deployed on Vercel, Spring Boot 3.4 + Spring Security JWT + Email OTP REST API on Render (Docker), MySQL 8.4 InnoDB persistence, Jenkins OnlineShopping-CI-CD pipeline, and SonarQube quality gate.',
  technologies: [
    'React.js',
    'Spring Boot',
    'Java',
    'MySQL',
    'Docker',
    'Jenkins',
    'SonarQube',
    'GitHub',
    'Vercel',
    'Render',
  ],
  features: [
    'Passwordless 6-digit Email OTP authentication with HMAC hashing, 5-minute TTL, cooldown, and rate limiting',
    'Full storefront (search, category/price filters, MySQL cart, COD checkout, tracking) & role-protected Admin Dashboard',
    'Automated 14-stage Jenkins CI/CD pipeline with JUnit 5, Vitest, SonarQube Quality Gate, Docker, and portfolio sync',
  ],
  githubUrl,
  liveUrl,
  fallbackMeta: {
    language: 'Java',
    stars: 0,
    forks: 0,
    updatedAt: new Date().toISOString(),
  },
};

const existingIndex = data.projects.findIndex((p) => p.repoName === repoName);
if (existingIndex >= 0) {
  const existing = data.projects[existingIndex];
  data.projects[existingIndex] = {
    ...existing,
    ...projectEntry,
    fallbackMeta: {
      ...existing.fallbackMeta,
      ...projectEntry.fallbackMeta,
    },
  };
  console.log(`Updated existing project card for "${repoName}" (idempotent).`);
} else {
  data.projects.unshift(projectEntry);
  console.log(`Added new project card for "${repoName}".`);
}

const serialized = `${headerComment}window.PORTFOLIO_DATA = ${JSON.stringify(data, null, 2)};\n`;
fs.writeFileSync(targetFile, serialized, 'utf8');
