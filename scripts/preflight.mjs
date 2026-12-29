import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const requiredFiles = [
  'index.html',
  'vercel.json',
  'src/app/App.tsx',
  'src/pages/LegalPages.tsx',
  'src/pages/CommunitiesPage.tsx',
  'src/pages/ProfilePage.tsx',
  'src/pages/AccountDashboardPage.tsx',
  'src/pages/PasswordRecoveryPage.tsx',
  'src/components/AvatarCropper.tsx',
  'src/pages/AdminResourcesPage.tsx',
  'src/pages/AdminSponsorsPage.tsx',
  'src/pages/AdminPeoplePage.tsx',
  'src/lib/legalAcceptance.ts',
  'src/components/LegalAcceptanceGate.tsx',
  'supabase/migrations/20261228000003_platform_operations.sql',
];

const missing = requiredFiles.filter((file) => !existsSync(resolve(root, file)));
if (missing.length) {
  console.error('Preflight failed. Missing required project files:');
  for (const file of missing) console.error(`  - ${file}`);
  process.exitCode = 1;
} else {
  console.log(`Project structure: OK (${requiredFiles.length} required files found).`);
}

const envExamplePath = resolve(root, '.env.example');
if (existsSync(envExamplePath)) {
  const envExample = readFileSync(envExamplePath, 'utf8');
  const requiredEnvKeys = ['VITE_SUPABASE_URL=', 'VITE_SUPABASE_PUBLISHABLE_KEY='];
  const missingEnvKeys = requiredEnvKeys.filter((key) => !envExample.includes(key));
  if (missingEnvKeys.length) {
    console.error(`Environment template is missing: ${missingEnvKeys.join(', ')}`);
    process.exitCode = 1;
  }
  if (/sb_secret_[A-Za-z0-9_-]{12,}|service_role\s*=\s*[^\s#]{12,}/i.test(envExample)) {
    console.error('A private Supabase credential pattern was found in .env.example. Remove it immediately.');
    process.exitCode = 1;
  }
  console.log('Environment template: OK (no private key pattern detected).');
} else {
  console.error('.env.example is missing.');
  process.exitCode = 1;
}

const ignorePath = resolve(root, '.gitignore');
if (existsSync(ignorePath)) {
  const ignore = readFileSync(ignorePath, 'utf8');
  if (!ignore.includes('.env') || !ignore.includes('*.local')) {
    console.error('.gitignore must exclude local environment files.');
    process.exitCode = 1;
  } else {
    console.log('Local environment files are ignored by Git: OK.');
  }
}

const vercel = JSON.parse(readFileSync(resolve(root, 'vercel.json'), 'utf8'));
if (!Array.isArray(vercel.rewrites) || !vercel.rewrites.some((rule) => rule.source === '/(.*)' && rule.destination === '/')) {
  console.error('Vercel SPA rewrite is missing or does not match the expected route.');
  process.exitCode = 1;
} else {
  console.log('Vercel SPA route fallback: OK.');
}

if (process.exitCode) {
  console.error('Preflight did not pass. Correct the reported issue before continuing.');
} else {
  console.log('Preflight checks passed. This does not replace live Supabase, browser, security or accessibility testing.');
}
