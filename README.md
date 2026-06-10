# Daily Claw

微信群日报助手：从 ClawBot 工作碎片和 Git 提交历史生成公司日报。

这个项目从早期飞书 demo 转向微信/ClawBot 场景。目标很朴素：白天随手把工作内容发给 ClawBot，下班时让它按公司格式整理日报，并尽量少废话。

## 当前能力

- 微信/ClawBot 短消息路由：你好、你是谁、日报、下班、记一下。
- 普通工作内容自动记为碎片，只回复 `记了`。
- 从一个或多个 Git 仓库读取当天提交。
- 按作者时间过滤 Git commit，避免 rebase/批量提交把昨天工作算到今天。
- 周一到周四输出 `明日工作`，周五输出 `下周工作`。
- 每日 `今日完成` 优先压成 2-3 条，计划压成 2 条。
- 本地生成并归档到 `reports/YYYY-MM-DD.md`。
- OpenClaw 插件通过 `reply_dispatch` 快速拦截，减少简单回复等待模型的时间。
- `before_prompt_build` 动态注入当前北京时间。

## 快速开始

初始化配置：

```bash
npm run start -- init
```

编辑 `config/daily-claw.json`，把 `git.repos[].path` 改成你的项目路径：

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

`config/daily-claw.json`、`data/`、`reports/` 都是本地文件，默认不会提交。

## CLI 用法

记录碎片：

```bash
node src/cli.js handle --text "记一下 修了登录页 bug" --user sibyl --group 公司日报群
```

生成日报：

```bash
node src/cli.js handle --text "能通过git记录帮我写一下今天的日报吗？" --user sibyl --group 公司日报群
```

直接指定日期：

```bash
node src/cli.js generate --date 2026-06-10 --write false
```

查看 Git 采集结果：

```bash
node src/cli.js commits --date today
```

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

## OpenClaw/微信接入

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

## 推荐 OpenClaw 模型配置

本仓库不保存 API key。下面只展示结构，密钥请放在本机 `~/.openclaw/openclaw.json` 或环境变量里。

```json
{
  "agents": {
    "defaults": {
      "model": {
        "primary": "openai/gpt-5.5",
        "fallbacks": ["dashscope/qwen-plus"]
      },
      "thinkingDefault": "off",
      "models": {
        "openai/gpt-5.5": {
          "alias": "gpt55",
          "params": {
            "thinking": "off",
            "reasoningEffort": "minimal"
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
            "cost": {
              "input": 0,
              "output": 0,
              "cacheRead": 0,
              "cacheWrite": 0
            },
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

## 角色约束

Bot 角色只使用这几个名字：

- 班味翻译官
- 日报搭子
- 下班代笔人
- 工位书记官

除日报正文外，每句话尽量不超过 20 个汉字。常见短回复可以是：

```text
1
111
收到
好的
记了
```

## 项目结构

```text
daily-claw/
├── config/
│   ├── daily-claw.example.json
│   └── SOUL.md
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
