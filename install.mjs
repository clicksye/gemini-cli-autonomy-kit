#!/usr/bin/env node
// Installs the kit into your Gemini CLI user directory (~/.gemini, or
// $GEMINI_CLI_HOME/.gemini). Shows the plan by default; --apply makes changes.
//
//   node install.mjs            show what would change
//   node install.mjs --apply    install (existing files are backed up first)
//   node install.mjs --remove   remove the policy and the kit's rules file
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const target = path.join(process.env.GEMINI_CLI_HOME || os.homedir(), '.gemini');
const mode = process.argv[2] || '--plan';
if (!['--plan', '--apply', '--remove'].includes(mode)) {
  console.error('Usage: node install.mjs [--apply | --remove]');
  process.exit(2);
}
const apply = mode !== '--plan';
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const policyDest = path.join(target, 'policies', 'autonomy.toml');
const rulesDest = path.join(target, 'GEMINI.md');
const rulesAlt = path.join(target, 'autonomy-kit.md');
const settingsDest = path.join(target, 'settings.json');
const KIT_MARK = '# Working rules (gemini-cli-autonomy-kit)';

function step(text, action) {
  console.log((apply ? 'DONE  ' : 'PLAN  ') + text);
  if (apply) action();
}
function backup(file) {
  if (fs.existsSync(file)) fs.copyFileSync(file, `${file}.bak-${stamp}`);
}
function readJson(file) {
  if (!fs.existsSync(file)) return {};
  const text = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
  try { return JSON.parse(text); } catch {
    console.error(`Cannot parse ${file}. Fix or move it, then run again. Nothing was changed.`);
    process.exit(1);
  }
}

if (mode === '--remove') {
  for (const file of [policyDest, rulesAlt]) {
    if (fs.existsSync(file)) step(`remove ${file}`, () => fs.rmSync(file));
  }
  if (fs.existsSync(rulesDest) && fs.readFileSync(rulesDest, 'utf8').startsWith(KIT_MARK)) {
    step(`remove ${rulesDest}`, () => fs.rmSync(rulesDest));
  }
  console.log('settings.json was left as is. Restore a settings.json.bak-* file if you want the old one back.');
  process.exit(0);
}

console.log(`Gemini CLI user directory: ${target}\n`);

step(`copy policies/autonomy.toml -> ${policyDest}`, () => {
  fs.mkdirSync(path.dirname(policyDest), { recursive: true });
  backup(policyDest);
  fs.copyFileSync(path.join(here, 'policies', 'autonomy.toml'), policyDest);
});

const kitRules = fs.readFileSync(path.join(here, 'config', 'GEMINI.md'), 'utf8');
const existingRules = fs.existsSync(rulesDest) ? fs.readFileSync(rulesDest, 'utf8') : null;
if (existingRules === null || existingRules.startsWith(KIT_MARK)) {
  step(`write working rules -> ${rulesDest}`, () => {
    backup(rulesDest);
    fs.writeFileSync(rulesDest, kitRules);
  });
} else {
  step(`your GEMINI.md exists: write ${rulesAlt} and add "@./autonomy-kit.md" to the end of GEMINI.md`, () => {
    fs.writeFileSync(rulesAlt, kitRules);
    if (!existingRules.includes('@./autonomy-kit.md')) {
      backup(rulesDest);
      fs.appendFileSync(rulesDest, `${existingRules.endsWith('\n') ? '' : '\n'}\n@./autonomy-kit.md\n`);
    }
  });
}

const settings = readJson(settingsDest);
const kitSettings = readJson(path.join(here, 'config', 'settings.json'));
const merged = structuredClone(settings);
for (const [section, values] of Object.entries(kitSettings)) {
  merged[section] = { ...(merged[section] || {}), ...values };
}
const changed = JSON.stringify(merged) !== JSON.stringify(settings);
if (changed) {
  step(`set general.defaultApprovalMode=auto_edit and security.disableYoloMode=true in ${settingsDest}`, () => {
    fs.mkdirSync(target, { recursive: true });
    backup(settingsDest);
    fs.writeFileSync(settingsDest, JSON.stringify(merged, null, 2) + '\n');
  });
} else {
  console.log(`OK    ${settingsDest} already has the kit settings`);
}

console.log(apply
  ? '\nInstalled. Restart Gemini CLI, then run /policies list to confirm the rules loaded.'
  : '\nNothing changed yet. Run "node install.mjs --apply" to install.');
