import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { bundledSkillRoot } from '../lib/skill-root.js';
import { apply } from '../lib/index.js';

test('fork ships one 定时任务 skill bundle with picker metadata', () => {
  const dir = path.join(bundledSkillRoot(import.meta.url), 'scheduled-tasks');
  const text = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8');

  assert.ok(text.startsWith('---\n'), 'frontmatter opens the file');
  for (const expected of [
    'name: scheduled-tasks',
    'wind-group: cron',
    'wind-group-label: 定时任务',
    'wind-kind: skill',
    'wind-label: 定时任务',
  ]) {
    assert.ok(text.includes(expected), `frontmatter carries ${expected}`);
  }
  // This deployment ships no experimental schedule-bundle tools, so the skill
  // documents `cron` as the only entry point and says so explicitly.
  assert.ok(text.includes('统一走 `cron` 工具'), 'the skill names cron as the only tool');
  assert.ok(text.includes('本部署没有启用上游实验性的'), 'the skill explains the missing schedule-bundle tools');
  assert.ok(text.includes('runMode'), 'the skill explains the in-chat run mode');
  assert.ok(text.includes('"in 30m"'), 'the skill shows the one-shot schedule form');
  assert.ok(text.includes('confirmCodeSwitch'), 'the skill names the code-switch confirmation field');
});

test('the host face publishes the bundled catalog through ctx.skills', () => {
  const source = fs.readFileSync(new URL('../lib/index.js', import.meta.url), 'utf8');

  assert.ok(source.includes("import { apply as applySkillFilesystem } from '@deepseek-ai/dsh-skill-filesystem'"));
  assert.ok(source.includes("ctx.inject(['skills']"));
  assert.ok(source.includes('providerName: \'wind-cron\''));
  assert.ok(source.includes('bundledSkillDir: bundledSkillRoot(import.meta.url)'));
  assert.equal(typeof apply, 'function');
});
