# Daily Claw

一个接在微信 ClawBot 后面的日报搭子。

白天你在微信群里明确让它记工作碎片，晚上它读取工作记录和 Git 提交历史，按公司格式生成日报。目标很简单：少问、少废话、少编造，下班时把今天讲清楚。

<p align="center">
  <img src="docs/assets/avatars/workstation-secretary.jpg" width="210" alt="工位书记官头像">
  <img src="docs/assets/avatars/deadline-reminder.jpg" width="210" alt="再催你来头像">
  <img src="docs/assets/avatars/office-standup.jpg" width="210" alt="工位围观头像">
</p>

## 它是谁

Daily Claw 的角色可以是这几个：

- 班味翻译官
- 日报搭子
- 下班代笔人
- 工位书记官

它不是聊天型人格陪伴，也不负责把一句“修了点东西”扩写成年度总结。它更像一个安静的工位书记员：你明确让它记，它就记；你说下班，它交稿。

## 微信里怎么用

```text
我：记一下 修了登录页接口文档
它：记了

我：记一下 对接供应商，确认透镜换货
它：记了

我：能通过 git 记录帮我写一下今天的日报吗？
它：
日期：6月10日
1、今日完成：
……
```

普通回复尽量短：

```text
1
111
收到
好的
记了
```

只有生成日报时才输出完整内容。

## 当前能力

- 接入微信 ClawBot，提供 Daily Claw 工具给模型调用。
- 普通聊天不走本地关键词抢答，由模型按上下文回复。
- 支持明确的“记一下 xxx”“日报”“下班”“打卡”“收工”工作流。
- 读取一个或多个 Git 仓库的当天提交记录。
- 按作者时间过滤 commit，减少 rebase 或批量提交带来的误判。
- 结合 Git 提交和用户碎片生成公司日报。
- 周一到周四输出“明日工作”，周五输出“下周工作”。
- “今日完成”默认压成 2-3 条，计划默认压成 2 条。
- 报告保存到 `reports/YYYY-MM-DD.md`。
- OpenClaw 插件会注入当前北京时间，并暴露 `daily_claw` 工具。

## 日报格式

周一到周四：

```text
日期：6月9日
1、今日完成：
固件新增电源管理与电量上报功能；编写服务器并发测试工具包，完成 HTTP API 低压并发测试并修复问题；对接供应商跟进物料。

2、遇到问题：
暂无

3、明日工作：
开展多并发、长连接测试；搭建虚拟设备模拟实测，优化系统性能。

4、需要帮助：
无
```

周五：

```text
日期：6月5日
1、今日完成：
通过淘宝、嘉立创平台分别完成机器人物料、PCB板及3D打印外壳采购下单；对接硬件厂商确认物料；排查并修复机器人服务器进程泄漏BUG。

2、遇到问题：
暂无

3、下周工作：
稳步推进宠物陪伴机器人项目，优化服务器性能、开展小程序测试，跟进各硬件供应商进度

4、需要帮助：
无
```

## 快速开始

初始化本地配置：

```bash
npm run start -- init
```

编辑 `config/daily-claw.json`，把 Git 仓库路径改成你的项目：

```json
{
  "git": {
    "repos": [
      {
        "id": "topsky-robot",
        "name": "topsky-robot",
        "path": "E:\\work\\topsky-robot",
        "authors": []
      }
    ]
  }
}
```

这些文件默认不提交：

- `config/daily-claw.json`
- `data/`
- `reports/`
- `tmp/`

## CLI 用法

记录一条工作碎片：

```bash
node src/cli.js handle --text "记一个 修了登录页接口文档" --user sibyl --group 公司日报群
```

生成今日日报：

```bash
node src/cli.js handle --text "日报" --user sibyl --group 公司日报群
```

直接指定日期：

```bash
node src/cli.js generate --date 2026-06-10 --write false
```

查看 Git 采集结果：

```bash
node src/cli.js commits --date today
```

查看已记录碎片：

```bash
node src/cli.js fragments --date today
```

## OpenClaw / 微信接入

1. 安装或启用 OpenClaw 的 `openclaw-weixin` channel。
2. 把 `extensions/daily-claw` 复制或链接到 `~/.openclaw/extensions/daily-claw`。
3. 在 OpenClaw 配置里启用插件：

```json
{
  "plugins": {
    "entries": {
      "daily-claw": {
        "enabled": true
      }
    }
  }
}
```

4. 如果项目不在 `E:\sibyl\daily-claw`，设置环境变量：

```json
{
  "env": {
    "vars": {
      "DAILY_CLAW_PROJECT_DIR": "E:\\sibyl\\daily-claw"
    }
  }
}
```

5. 扫码登录微信：

```bash
npm run weixin:login
```

6. 重启网关：

```bash
openclaw gateway restart
```

## 推荐模型配置

仓库不保存 API key。密钥请放在本机 OpenClaw 配置或环境变量里。

```json
{
  "agents": {
    "defaults": {
      "model": {
        "primary": "openai/gpt-5.5",
        "fallbacks": ["dashscope/qwen-plus"]
      },
      "thinkingDefault": "xhigh",
      "models": {
        "openai/gpt-5.5": {
          "alias": "gpt55",
          "params": {
            "thinking": "xhigh",
            "reasoningEffort": "xhigh"
          }
        }
      }
    }
  },
  "models": {
    "providers": {
      "openai": {
        "baseUrl": "https://code.rucodes.cc",
        "api": "openai-responses",
        "apiKey": "${OPENAI_API_KEY}",
        "models": [
          {
            "id": "gpt-5.5",
            "name": "GPT-5.5",
            "reasoning": true,
            "input": ["text", "image"],
            "contextWindow": 1000000,
            "maxTokens": 128000,
            "compat": {
              "supportsStore": false
            }
          }
        ]
      }
    }
  }
}
```

## 项目结构

```text
daily-claw/
├── config/
│   ├── daily-claw.example.json
│   └── SOUL.md
├── docs/
│   └── assets/
│       └── avatars/
├── extensions/
│   └── daily-claw/
│       ├── index.ts
│       └── openclaw.plugin.json
├── scripts/
│   └── weixin-login.mjs
├── src/
│   ├── cli.js
│   ├── config.js
│   ├── dates.js
│   ├── git.js
│   ├── report.js
│   ├── router.js
│   └── store.js
└── test/
    └── router.test.js
```

## 测试

```bash
npm test
node src/cli.js generate --date today --write false
```

## License

[MIT](LICENSE)
