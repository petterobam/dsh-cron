import { RECIPES as BASE_RECIPES } from './recipes.js';

/**
 * Enhanced Verified Recipes Catalog with guided parameters, dependencies, and test runs (#322).
 */

export const EXTENDED_RECIPES = [
  ...BASE_RECIPES,
  {
    id: 'recipe_gitea_issues_digest',
    category: 'maintenance',
    title: 'Gitea 缺陷周报',
    description: '汇总本地 Gitea 中未解决的缺陷与需求类 issue，并给出分诊状态。',
    type: 'llm',
    schedule: '0 9 * * 1',
    scheduleText: '每周一 09:00',
    prompt: '查询 Gitea 中处于打开状态的 issue：按优先级与范围分组，标出长期未处理的条目，输出一份可执行的每周分诊摘要。',
    channels: ['telegram'],
    silentRule: '当过去 7 天没有新增或更新的 issue 时保持静默。',
    dependencies: {
      integrations: ['gitea'],
      credentials: ['giteaTokenRef'],
    },
    parameters: [
      { name: 'repo', label: '仓库（owner/name）', type: 'string', default: 'goodandready/dsh-cron' },
      { name: 'daysBack', label: '回溯天数', type: 'number', default: 7 },
    ],
  },
  {
    id: 'recipe_security_dependency_audit',
    category: 'security',
    title: 'NPM 依赖安全审计',
    description: '在仓库目录执行 npm audit，并在出现严重或高危漏洞时告警。',
    type: 'script',
    schedule: '0 6 * * 1',
    scheduleText: '每周一 06:00',
    prompt: 'npm audit --audit-level=high 2>&1 || { echo "CRITICAL / HIGH vulnerabilities found!"; exit 1; }',
    channels: ['telegram'],
    silentRule: '当 npm audit 未发现严重/高危漏洞时保持静默。',
    dependencies: {
      integrations: ['shell'],
    },
    parameters: [
      { name: 'cwd', label: '工作目录', type: 'string', default: '.' },
    ],
  },
  {
    id: 'recipe_model_cost_summary',
    category: 'system',
    title: '每日模型花费与 Token 统计',
    description: '统计最近 24 小时各模型的花费与 token 用量，超过阈值时告警。',
    type: 'llm',
    schedule: '0 23 * * *',
    scheduleText: '每天 23:00',
    prompt: '分析所有已开启定时任务的 token 用量台账：按模型给出费用明细，并指出异常波动。',
    channels: ['telegram'],
    silentRule: '当每日总花费低于阈值时保持静默。',
    dependencies: {
      integrations: ['cron-store'],
    },
    parameters: [
      { name: 'thresholdUsd', label: '告警阈值（美元）', type: 'number', default: 1.0 },
    ],
  },
];

/**
 * Validate recipe dependencies against host settings.
 * Returns { ok: boolean, missing: string[] }
 */
export function validateRecipeDependencies(recipe, settings = {}) {
  if (!recipe || !recipe.dependencies) return { ok: true, missing: [] };
  const missing = [];
  const deps = recipe.dependencies;

  if (Array.isArray(deps.credentials)) {
    for (const cred of deps.credentials) {
      if (!settings[cred] && !settings[cred.replace('Ref', '')]) {
        missing.push(`凭据：${cred}`);
      }
    }
  }

  if (Array.isArray(deps.integrations)) {
    for (const integ of deps.integrations) {
      if (integ === 'gitea' && !settings.giteaBaseUrl) {
        missing.push('集成：Gitea（未配置 giteaBaseUrl）');
      }
    }
  }

  return {
    ok: missing.length === 0,
    missing,
  };
}

export function listVerifiedRecipes(settings = {}) {
  return EXTENDED_RECIPES.map((r) => {
    const depCheck = validateRecipeDependencies(r, settings);
    return {
      ...r,
      dependenciesValid: depCheck.ok,
      missingDependencies: depCheck.missing,
    };
  });
}
