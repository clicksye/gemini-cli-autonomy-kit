#!/usr/bin/env node
// Starts Gemini CLI with a clean environment so the agent's shell cannot see
// API keys and tokens that happen to be set in your terminal.
//
//   node bin/gemini-clean-env.mjs [--key-file <path>] [--check] [-- <gemini args>]
//
// - Removes inherited variables whose names look like secrets (API keys, tokens,
//   passwords, cloud credentials).
// - If --key-file is given (or ~/.config/gemini-autonomy/gemini.env exists),
//   reads GEMINI_API_KEY from it. Otherwise GEMINI_API_KEY from your terminal
//   is kept. It is the only key-like variable Gemini CLI receives.
//   Keep that file outside every project folder.
// - --check prints which variables would be removed (names only) and exits.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { spawnSync } from 'node:child_process';

const SECRET_NAME = /(API_?KEY|ACCESS_?KEY|SECRET|TOKEN|PASSWORD|PASSWD|CREDENTIAL|PRIVATE_?KEY|COOKIE|AUTH)/i;
const ALSO_DROP = new Set(['NODE_OPTIONS', 'GOOGLE_APPLICATION_CREDENTIALS', 'GEMINI_CLI_TRUST_WORKSPACE']);

const argv = process.argv.slice(2);
const split = argv.indexOf('--');
const own = split === -1 ? argv : argv.slice(0, split);
const geminiArgs = split === -1 ? [] : argv.slice(split + 1);

let keyFile = path.join(os.homedir(), '.config', 'gemini-autonomy', 'gemini.env');
let keyFileGiven = false;
let check = false;
for (let i = 0; i < own.length; i++) {
  if (own[i] === '--key-file' && own[i + 1]) { keyFile = path.resolve(own[++i]); keyFileGiven = true; }
  else if (own[i] === '--check') check = true;
  else { console.error(`Unknown option: ${own[i]}`); process.exit(2); }
}

const env = { ...process.env };
// GEMINI_API_KEY from your terminal is kept unless a key file replaces it.
const removed = Object.keys(env).filter(k => k !== 'GEMINI_API_KEY' && (SECRET_NAME.test(k) || ALSO_DROP.has(k.toUpperCase())));
for (const k of removed) delete env[k];

if (fs.existsSync(keyFile)) {
  const parsed = parseEnv(fs.readFileSync(keyFile, 'utf8'));
  if (!parsed.GEMINI_API_KEY?.trim()) {
    console.error(`${keyFile} has no GEMINI_API_KEY line.`);
    process.exit(1);
  }
  env.GEMINI_API_KEY = parsed.GEMINI_API_KEY.trim();
} else if (keyFileGiven) {
  console.error(`Key file not found: ${keyFile}`);
  process.exit(1);
}

if (check) {
  console.log(`Removed ${removed.length} variable(s): ${removed.sort().join(', ') || '(none)'}`);
  console.log(fs.existsSync(keyFile) ? `GEMINI_API_KEY: loaded from ${keyFile}` : (env.GEMINI_API_KEY ? 'GEMINI_API_KEY: kept from your terminal' : 'GEMINI_API_KEY: not set (Gemini CLI will use its own sign-in)'));
  process.exit(0);
}

const result = spawnSync('gemini', geminiArgs, { env, stdio: 'inherit', shell: process.platform === 'win32' });
if (result.error) {
  console.error(result.error.code === 'ENOENT'
    ? 'Gemini CLI not found. Install it with: npm install -g @google/gemini-cli'
    : String(result.error));
  process.exit(1);
}
process.exit(result.status ?? 1);
