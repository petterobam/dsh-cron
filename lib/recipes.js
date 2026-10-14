/**
 * Built-in recipe hub (#48): preconfigured monitoring jobs a user can create in
 * one click instead of hand-writing shell commands.
 *
 * Two rules shape every entry:
 *   - read-only. No recipe deletes, prunes, restarts or installs anything; the
 *     worst a bad match can do is print output. Destructive maintenance stays a
 *     deliberate, hand-written task.
 *   - no secrets and no private endpoints. Everything here is a public command
 *     or a self-contained check.
 *
 * Recipes are ordinary task presets: the UI opens the normal form with the
 * fields prefilled, so nothing is created without an explicit action.
 */

export const RECIPE_CATEGORIES = [
  { id: 'system', title: '系统健康' },
  { id: 'services', title: '服务与容器' },
  { id: 'storage', title: '存储' },
  { id: 'security', title: '安全' },
  { id: 'maintenance', title: '维护窗口' },
  { id: 'ci', title: 'CI 与代码评审' },
];

/** Commands a recipe must never contain, checked by the test suite. */
/**
 * Commands a recipe must never contain, checked by the test suite.
 *
 * Deliberately broad: this is a gate for the curated catalog, not a sandbox, so
 * a false positive costs one recipe while a false negative ships a recipe that
 * destroys something. An independent review of this block defeated the first
 * version with `find -delete`, `shred`, `mv` and `apt purge`, so the list now
 * covers deletion and wiping, raw device writes, service and container state,
 * packages, users and permissions, scheduling and the network edge, power state
 * and writes outside the working tree.
 */
const DESTRUCTIVE_PATTERNS = [
  /\brm\b/i,
  /\bunlink\b/i,
  /\bshred\b/i,
  /\bwipefs\b/i,
  /\bmkfs\b/i,
  /\btruncate\b/i,
  /\bfind\b[^|;]*\s-delete\b/i,
  /\bmv\s+[^|;]*\/etc\//i,
  /\bdd\b/i,
  /\bof=\/dev\//i,
  /\bsystemctl\s+(stop|restart|disable|mask|kill)\b/i,
  /\bkill(all)?\b/i,
  /\bdocker\s+(?:[a-z-]+\s+)*(rm|rmi|prune|stop|kill|down)\b/i,
  /\bdocker\s+volume\s+rm\b/i,
  /\bapt(-get)?\s+(install|remove|purge|autoremove|upgrade|dist-upgrade|full-upgrade)\b/i,
  /\bdpkg\s+(-r|-P|--purge)\b/i,
  /\byum\s+(remove|erase|update|install)\b/i,
  /\bpip3?\s+uninstall\b/i,
  /\bnpm\s+(uninstall|rm)\b/i,
  /\buserdel\b/i,
  /\bgroupdel\b/i,
  /\bchmod\s+(-R\s+)?0?777\b/i,
  /\bchown\s+-R\b/i,
  /\bcrontab\s+-r\b/i,
  /\biptables\b/i,
  /\bnft\s+(flush|delete)\b/i,
  /\bufw\s+disable\b/i,
  /\bshutdown\b/i,
  /\breboot\b/i,
  /\bhalt\b/i,
  /\bpoweroff\b/i,
  />\s*\/(etc|var|usr|boot)\//i,
  /\btee\s+\/(etc|var|usr|boot)\//i,
  /\bsed\s+-i\b/i,
];

export const RECIPES = [
  {
    id: 'recipe_disk_pressure',
    category: 'system',
    title: '磁盘占用告警',
    description: '报告使用率超过 80% 的分区；一切正常时保持静默。',
    type: 'script',
    schedule: '0 8 * * *',
    scheduleText: '每天 08:00',
    prompt: "df -h -x tmpfs -x devtmpfs | awk 'NR==1 || $5+0 > 80'",
    channels: ['telegram'],
    silentRule: '当输出中没有任何文件系统使用率超过 80% 时保持静默；否则报告超限的行。',
  },
  {
    id: 'recipe_memory_pressure',
    category: 'system',
    title: '内存与交换分区压力',
    description: '报告内存与交换分区状态；交换分区未被使用时保持静默。',
    type: 'script',
    schedule: '0 */6 * * *',
    scheduleText: '每 6 小时',
    prompt: 'free -m && echo "---" && uptime',
    channels: ['telegram'],
    silentRule: '当交换分区使用量为 0 MB 且平均负载低于 CPU 核心数时保持静默；否则报告具体数值。',
  },
  {
    id: 'recipe_failed_units',
    category: 'services',
    title: 'systemd 失败单元',
    description: '列出失败的 systemd 单元；列表为空时保持静默。',
    type: 'script',
    schedule: '0 * * * *',
    scheduleText: '每小时',
    prompt: 'systemctl --failed --no-pager --no-legend',
    channels: ['telegram'],
    silentRule: '当输出中没有失败单元时保持静默；否则逐条报告失败的单元。',
  },
  {
    id: 'recipe_journal_errors',
    category: 'services',
    title: '系统日志中的错误',
    description: '汇总最近 24 小时 error 级别的系统日志。',
    type: 'script',
    schedule: '30 8 * * *',
    scheduleText: '每天 08:30',
    prompt: "journalctl -p err --since '24 hours ago' --no-pager | tail -n 40",
    channels: ['telegram'],
    silentRule: '当输出中没有错误行时保持静默；否则归纳反复出现的故障。',
  },
  {
    id: 'recipe_container_health',
    category: 'services',
    title: '容器健康状态',
    description: '列出非 Up 状态的容器；未安装 Docker 时静默跳过。',
    type: 'script',
    schedule: '*/30 * * * *',
    scheduleText: '每 30 分钟',
    prompt: "command -v docker >/dev/null 2>&1 || { echo 'docker is not installed'; exit 0; }; docker ps --format '{{.Names}}\\t{{.Status}}\\t{{.Image}}'",
    channels: ['telegram'],
    silentRule: '当列出的容器全部为 Up、且没有容器处于重启中时保持静默；否则报告异常的容器。',
  },
  {
    id: 'recipe_log_growth',
    category: 'storage',
    title: '日志目录增长',
    description: '跟踪 /var/log 的总体积与其中最大的文件。',
    type: 'script',
    schedule: '0 9 * * 1',
    scheduleText: '每周一 09:00',
    prompt: "du -sh /var/log 2>/dev/null; du -ah /var/log 2>/dev/null | sort -rh | head -n 10",
    channels: ['telegram'],
    silentRule: '当 /var/log 小于 1 GB 时保持静默；否则报告总量与最大的文件。',
  },
  {
    id: 'recipe_backup_freshness',
    category: 'storage',
    title: '备份新鲜度',
    description: '展示最新的备份文件，让停滞的备份任务暴露出来。',
    type: 'script',
    schedule: '0 7 * * *',
    scheduleText: '每天 07:00',
    prompt: "ls -lt /var/backups 2>/dev/null | head -n 5 || echo 'no /var/backups directory'",
    channels: ['telegram'],
    silentRule: '当最新备份文件在 48 小时以内时保持静默；超过 48 小时或备份目录缺失时必须报告。',
  },
  {
    id: 'recipe_certificate_expiry',
    category: 'security',
    title: '证书到期提醒',
    description: '报告 30 天内到期的 TLS 证书。',
    type: 'script',
    schedule: '0 8 * * 1',
    scheduleText: '每周一 08:00',
    prompt: "find /etc/letsencrypt/live -name fullchain.pem 2>/dev/null | while read -r cert; do days=$(( ( $(date -d \"$(openssl x509 -enddate -noout -in \"$cert\" | cut -d= -f2)\" +%s) - $(date +%s) ) / 86400 )); echo \"$days days  $cert\"; done",
    channels: ['telegram'],
    silentRule: '当所有证书的剩余有效期都超过 30 天时保持静默；否则报告即将到期的证书。',
  },
  {
    id: 'recipe_pending_updates',
    category: 'security',
    title: '待安装的系统更新',
    description: '统计可升级的软件包数量，不执行任何安装动作。',
    type: 'script',
    schedule: '0 10 * * 5',
    scheduleText: '每周五 10:00',
    prompt: "command -v apt >/dev/null 2>&1 || { echo 'apt is not available'; exit 0; }; apt list --upgradable 2>/dev/null | tail -n +2 | wc -l",
    channels: ['telegram'],
    silentRule: '当没有待更新项时保持静默；否则报告数量，并说明安装需要人工执行。',
  },
  {
    id: 'recipe_uptime_review',
    category: 'maintenance',
    title: '每周运行状态小结',
    description: '每周一条简短小结：运行时长、负载与当前内核版本。',
    type: 'script',
    schedule: '0 9 * * 1',
    scheduleText: '每周一 09:00',
    prompt: 'uptime && echo "---" && uname -r && echo "---" && df -h / | tail -n 1',
    channels: ['telegram'],
  },
  {
    id: 'recipe_pr_reviewer',
    category: 'ci',
    title: '自动 PR 评审（#33）',
    description: '定期检查 Gitea 中处于打开状态的 Pull Request，并由智能体给出评审分析。',
    type: 'llm',
    schedule: '*/30 * * * *',
    scheduleText: '每 30 分钟',
    prompt: '检查 Gitea 仓库中处于打开状态的 Pull Requests：查看改动 diff，评估代码质量，核对测试覆盖，并给出一份简明的评审结论。',
    channels: ['telegram', 'gitea'],
    silentRule: '当没有打开的 PR、也没有新的提交需要评审时保持静默。',
  },
];

/** Detached copy of the catalog, safe to hand to the UI. */
export function listRecipes() {
  const destructive = findDestructiveRecipe();
  const safeRecipes = destructive ? RECIPES.filter((r) => r.id !== destructive.id) : RECIPES;
  return safeRecipes.map((recipe) => ({ ...recipe, channels: [...(recipe.channels || [])] }));
}

export function recipesByCategory() {
  return RECIPE_CATEGORIES.map((category) => ({
    ...category,
    recipes: listRecipes().filter((recipe) => recipe.category === category.id),
  }));
}

/**
 * The panel's "recommended" list: the same catalog, flattened, so the hub is
 * the single source instead of a second hand-written list (legacy shape kept).
 */
export function recipeRecommendations(limit = 6) {
  return listRecipes()
    .slice(0, limit)
    .map((recipe) => ({
      id: recipe.id,
      title: recipe.title,
      schedule: recipe.schedule,
      scheduleText: recipe.scheduleText,
      prompt: recipe.prompt,
      description: recipe.description,
      type: recipe.type,
      category: recipe.category,
      channels: recipe.channels,
      silentRule: recipe.silentRule || '',
    }));
}

/** A recipe must never contain a destructive command. */
export function findDestructiveRecipe(recipes = RECIPES) {
  for (const recipe of recipes) {
    for (const pattern of DESTRUCTIVE_PATTERNS) {
      if (pattern.test(String(recipe.prompt || ''))) {
        return { id: recipe.id, pattern: String(pattern) };
      }
    }
  }
  return null;
}
