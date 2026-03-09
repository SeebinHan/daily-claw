# Daily Claw

**打工人的加班打卡 & 日报/周报/月报自动化工具**

基于 [OpenClaw-cn](https://github.com/jiulingyun/openclaw-cn) + 飞书，让小龙虾帮你记录加班、生成报告。

## 功能

- **碎片记录** — 白天随手给龙虾发消息，记录工作内容
- **一键打卡** — 下班发送"打卡"，自动计算加班时长
- **日报生成** — AI 整理碎片记录，生成飞书文档日报
- **周报/月报** — 定时自动汇总，生成报告推送给你
- **加班统计** — 飞书多维表格仪表盘，可视化加班时长
- **有薪/无薪区分** — 自动区分有加班费和无加班费的时长
- **补卡支持** — 忘了打卡？第二天补录也行

## 加班规则（默认）

| 场景 | 时间段 | 加班 | 有薪 |
|------|--------|------|------|
| 工作日 | 18:30 前 | - | - |
| 工作日 | 18:30 - 19:30 | ✅ | ❌ |
| 工作日 | 19:30 后 | ✅ | ✅ |
| 周末/法定节假日 | 全天 | ✅ | ✅ |

> 可在 `config/rules.yaml` 中自定义规则。

## 快速开始

### 前提条件

- [OpenClaw-cn](https://github.com/jiulingyun/openclaw-cn) >= 0.1.7 已安装并运行
- 飞书开放平台应用（[创建指南](docs/feishu-setup.md)）
- AI 模型 API Key

### 安装

```bash
# 1. 克隆项目
git clone https://github.com/你的用户名/daily-claw.git
cd daily-claw

# 2. 复制配置文件
cp config/rules.example.yaml config/rules.yaml
cp config/openclaw.example.yaml config/openclaw.yaml

# 3. 编辑配置（填入飞书凭证和 API Key）
# 参考 docs/feishu-setup.md

# 4. 将技能包复制到 OpenClaw 工作区
cp -r skills/* ~/.openclaw/skills/

# 5. 将 SOUL.md 合并到你的 OpenClaw 配置
cat config/SOUL.md >> ~/.openclaw/SOUL.md

# 6. 配置定时任务
# 参考 docs/cron-setup.md
```

### 使用

```
你：改了登录bug
龙虾：✅ 已记录

你：打卡
龙虾：⏰ 已记录下班时间 21:15
      今日加班 2小时45分钟（有薪 1小时45分钟）
      ✅ 日报已生成

你：补卡 昨天 22:00
龙虾：✅ 已补录
```

## 项目结构

```
daily-claw/
├── README.md                          # 项目说明
├── LICENSE                            # MIT 许可证
├── .gitignore
├── config/                            # 配置文件
│   ├── SOUL.md                        # OpenClaw 人格配置
│   ├── rules.example.yaml             # 加班规则模板
│   ├── rules.yaml                     # 加班规则（用户自定义，不提交）
│   ├── openclaw.example.yaml          # OpenClaw 配置模板
│   ├── openclaw.yaml                  # OpenClaw 配置（不提交）
│   └── holidays/                      # 法定节假日数据
│       └── 2026.json
├── skills/                            # OpenClaw 技能包
│   ├── clock-in/                      # 打卡/补卡技能
│   │   ├── skill.json
│   │   └── prompt.md
│   ├── daily-report/                  # 日报生成技能
│   │   ├── skill.json
│   │   └── prompt.md
│   ├── weekly-report/                 # 周报生成技能
│   │   ├── skill.json
│   │   └── prompt.md
│   └── monthly-report/                # 月报生成技能
│       ├── skill.json
│       └── prompt.md
├── scripts/                           # 辅助脚本
│   └── init-bitable.md                # 多维表格初始化指南
├── docs/                              # 文档
│   ├── plans/                         # 设计文档
│   ├── feishu-setup.md                # 飞书应用创建指南
│   ├── cron-setup.md                  # 定时任务配置指南
│   └── images/                        # 文档图片
└── .github/
    └── workflows/                     # CI（预留）
```

## 文档

- [设计文档](docs/plans/2026-03-09-daily-claw-design.md)
- [飞书应用创建指南](docs/feishu-setup.md)
- [定时任务配置](docs/cron-setup.md)

## 自定义

### 修改加班规则

编辑 `config/rules.yaml`：

```yaml
overtime:
  workday_start: "18:30"        # 加班起算时间
  paid_start: "19:30"           # 有薪加班起算时间
  weekend_all_paid: true        # 周末全部算有薪
  holiday_all_paid: true        # 节假日全部算有薪
```

### 修改日报模板

编辑 `skills/daily-report/prompt.md` 中的日报格式模板。

## 技术栈

- [OpenClaw-cn](https://github.com/jiulingyun/openclaw-cn) — AI Agent 框架
- [飞书开放平台](https://open.feishu.cn/) — 机器人 + 多维表格 + 云文档
- AI 模型 — Claude / GPT / 国产模型均可

## 许可证

[MIT](LICENSE)

## 致谢

- [OpenClaw](https://github.com/openclaw/openclaw) — 原版开源 AI 助手框架
- [OpenClaw-cn](https://github.com/jiulingyun/openclaw-cn) — 中文社区版
