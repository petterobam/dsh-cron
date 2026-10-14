---
name: scheduled-tasks
description: 用对话创建、调整、暂停、立即运行或删除定时任务（cron），支持 Shell 脚本、Node/Python、HTTP、SSH、Docker、LLM 智能体作业与多渠道通知。
metadata:
  wind-group: cron
  wind-group-label: 定时任务
  wind-group-order: 40
  # 定时任务是一个能力（面板 + 技能），不是一种“项目类型”：分组只出现在合成器的
  # 技能选择器里，不在左侧栏生成需要选目录的工作区分组。
  wind-group-rail: false
  wind-kind: skill
  wind-label: 定时任务
  wind-order: 10
---

# 定时任务（cron）

用户在对话里说「每天早上 8 点检查磁盘」「每周一给我一份周报」「三十分钟后提醒我」这类需求时，用本技能创建或管理定时任务——不需要用户打开面板。

## 唯一的工具：`cron`

本部署没有启用上游实验性的 `schedule_create` / `schedule_list` 工具集，定时与提醒统一走 `cron` 工具（或让用户打开「定时任务」面板）：

- **会话内的快速提醒 / 一次性定时**：`schedule` 写 `"in 30m"` 或 `"at: 2026-10-15T09:00:00Z"`，并把 `runMode` 设为 `"current"`（在当前对话里提醒，不开独立会话）。
- **长期后台任务**（周期执行、脚本执行、跑完推送到 Telegram/Discord/Slack/ntfy/Bark/PushPlus/语音/看板）：默认 `runMode: "isolated"` 独立会话执行。

## `cron` 工具

`cron` 是统一入口，`action` 取 `create | list | get | update | pause | resume | run | delete`。

创建（`action: "create"`）时常用字段：

| 字段 | 说明 |
| --- | --- |
| `title` | 任务名，用中文短句，例如「磁盘占用告警」 |
| `schedule` | cron 表达式 `"0 8 * * *"`、简写 `"@daily"`、间隔 `"every 30m"`、一次性 `"in 30m"` / `"at: 2026-10-15T09:00:00Z"` |
| `timezone` | IANA 时区，用户没说就保持服务器默认（本部署为 Asia/Shanghai） |
| `type` | `llm`（智能体作业，默认）/ `script` / `node` / `python` / `http` / `ssh` / `docker` / `skill` / `workflow` |
| `prompt` | LLM 作业写清要做什么、产出什么；脚本作业写具体命令 |
| `silentRule` | 自然语言的静默条件，例如「磁盘都低于 80% 时保持静默」 |
| `channels` | 推送渠道，例如 `["telegram"]`；需要用户已配置相应渠道 |
| `fallbackModel` | 主模型失败后重试一次的模型（可选） |
| `runMode` | `current`（在当前会话里跑）或 `isolated`（独立会话，默认） |
| `maxRuntimeSeconds` | 单次执行超时 |
| `overlapPolicy` | `skip`（默认）/ `queue` / `replace` |

## 对话流程

1. 先把用户的自然语言需求翻译成 `title + schedule + type + prompt`，并用一句中文复述（含执行时间和时区）再创建；一次性或模糊时间（「下午」「明天早上」）先和用户确认具体时间。
2. `type` 为 `script` / `node` / `python` / `ssh` / `docker` 时属于会执行代码的任务：**必须**显式说明将执行什么命令，得到用户确认后再创建；把已有任务改成这类类型时需要带 `confirmCodeSwitch: true`。
3. 只读类监控（磁盘、内存、日志、证书、备份新鲜度）可以直接创建并配 `silentRule`，避免每次成功都打扰用户。
4. 创建完成后，把任务 ID 与「下次执行时间」告诉用户，并说明可以在「定时任务」面板里暂停、立即运行或查看历史。
5. 列表/状态类问题用 `action: "list"`（可按 `status` 过滤），不要凭记忆回答。

## 安全边界

- 不要在任务里写入密钥、Token、私密地址；需要凭据时引用凭据名称（凭据由 DSH 凭据库或渠道配置提供）。
- 不要创建会删除/覆盖数据、重启服务、改权限或访问未知远程主机的任务；确有必要时先说明风险并让用户明确确认。
- 内置的推荐任务（面板「推荐任务」）都是只读检查，可以作为模板参考。
