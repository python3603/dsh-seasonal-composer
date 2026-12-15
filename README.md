<div align="center">

<img src="https://raw.githubusercontent.com/python3603/dsh-seasonal-composer/main/assets/icon-256.png" width="108" height="108" alt="dsh-seasonal-composer icon" />

# ✦ dsh-seasonal-composer ✦

### 让 DeepSeek Harness 输入框随四季流转、与岁时佳节同频

*春樱轻落 · 夏萤漫游 · 秋枫金杏 · 冬雪凝霜 · 岁时十节限定彩蛋*

[![npm version](https://img.shields.io/npm/v/dsh-seasonal-composer?color=38bdf8&style=flat-square)](https://www.npmjs.com/package/dsh-seasonal-composer)
[![License: MIT](https://img.shields.io/badge/License-MIT-f472b6?style=flat-square)](./LICENSE)
[![DSH Compatibility](https://img.shields.io/badge/DSH-0.2.x%20%7C%200.3.x-fb923c?style=flat-square)](https://github.com/python3603/dsh-seasonal-composer)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-22c55e?style=flat-square)](./package.json)

[English](./README.en.md) · **简体中文** · [更新日志](./CHANGELOG.md)

</div>

---

> 写代码、查资料、与 AI 深夜长谈时，输入框不该只是一块冰冷的矩形边框。
>
> **dsh-seasonal-composer** 依照**气象学四季划分标准（MAM / JJA / SON / DJF）**与浏览器原生 **ICU 农历引擎**，把一年四季的微风与十个传统及现代节日的灯火，轻轻安放在 DeepSeek Harness（DSH）对话框之上——敲下字符时粒子微扬，按下回车时星火迸发，随手一按 `Alt + Shift + S` 即可穿越四时风物。

---

## 🎆 实机氛围预览

<table>
  <tr>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/python3603/dsh-seasonal-composer/main/assets/preview-winter.png" alt="冬季 · 飞雪凝霜" />
      <br />
      <sub><b>❄️ 冬季 · 飞雪凝霜</b> — 六瓣冰晶飞雪与输入框顶边微积雪</sub>
    </td>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/python3603/dsh-seasonal-composer/main/assets/preview-spring-festival.png" alt="春节 · 瑞雪迎春" />
      <br />
      <sub><b>🏮 春节 · 瑞雪迎春</b> — 顶边红金摇曳灯笼、鎏金祥光与新春烟花</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/python3603/dsh-seasonal-composer/main/assets/preview-christmas.png" alt="圣诞节 · 冬夜星灯" />
      <br />
      <sub><b>🎄 圣诞节 · 冬夜星灯</b> — 复古呼吸彩灯串点亮输入框顶边与冬夜飞雪</sub>
    </td>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/python3603/dsh-seasonal-composer/main/assets/preview-panel.png" alt="交互控制面板" />
      <br />
      <sub><b>🎛️ 交互控制面板</b> — 定制 SVG 四季卡片、10 大节日预览与 5 档动态范围</sub>
    </td>
  </tr>
</table>

---

## 🌸 气象学四季 · 四时流转

严格采用气象学四季标准，支持在面板内一键切换**北半球 / 南半球**，让季节与真实的气候节律同步：

| 季节 | 气象学月份（北 / 南半球） | 意境主题 | 输入框视觉细节 |
| :---: | :---: | :---: | :--- |
| 🌸 **春季** | `3–5 月` (MAM) / `9–11 月` | **落樱微风 · 新芽晨曦** | 粉樱花瓣轻旋飘落，夹杂嫩绿新芽微光与柔粉氛围光边 |
| ☀️ **夏季** | `6–8 月` (JJA) / `12–2 月` | **流萤晴海 · 仲夏微光** | 暖黄萤火虫呼吸游弋，晴海微光气泡轻升，浅蓝清风氛围 |
| 🍁 **秋季** | `9–11 月` (SON) / `3–5 月` | **枫叶银杏 · 琥珀暖风** | 五裂红枫与扇形银杏金叶摇曳翻落，琥珀金橘暖光萦绕 |
| ❄️ **冬季** | `12–2 月` (DJF) / `6–8 月` | **飞雪凝霜 · 冰晶微积** | 六瓣冰晶雪花缓降，输入框顶边凝结细腻积雪轮廓与冰蓝微光 |

---

## 🏮 岁时十节 · 限定彩蛋

内置浏览器 / Node 原生 `Intl.DateTimeFormat("en-u-ca-chinese")` 农历引擎（**零第三方农历库依赖**，精确排除闰月并兼容农历大月三十 / 小月廿九除夕），到达节日窗口自动切换，平时也可在控制面板随时点亮预览：

| 节日 | 触发时段 | 专属特效与顶边微装饰 |
| :---: | :---: | :--- |
| 🏮 **春节** | 农历除夕 – 正月初七 | 顶边双侧红金微缩摇曳灯笼 + 鎏金渐变祥光带 + 烟花与金箔 |
| 🎄 **圣诞节** | 公历 12/23 – 12/26 | 输入框顶边串联复古呼吸暖彩灯串 + 圣诞飞雪与金色星芒 |
| 🏮 **元宵节** | 农历正月十四 – 十六 | 暖橙孔明灯自输入框缓缓升空，灯影摇曳 |
| 🌕 **中秋节** | 农历八月十四 – 十六 | 清辉满月光晕柔照卡片 + 金桂花瓣随微风散落 |
| 🎆 **元旦跨年** | 公历 12/31 – 1/2 | 香槟色星彩、跨年礼花与星尘迸发 |
| 🎋 **端午节** | 农历五月初四 – 初六 | 青翠竹叶随风拂过 + 碧波微光 |
| 🌌 **七夕节** | 农历七月初七 | 鹊桥星河紫粉光点与漂浮微光爱心 |
| 💝 **情人节** | 公历 2/14 | 玫瑰粉金漂浮爱心与浪漫花瓣 |
| 🎇 **国庆节** | 公历 10/1 – 10/3 | 红金庆典礼花与鎏金星尘 |
| 🎃 **万圣节** | 公历 10/30 – 11/1 | 幽紫南瓜微光 + 拍翼小蝠与俏皮小幽灵 |

---

## 🎚️ 5 档动画动态范围 & 交互体验

从专注写作时的克制微光，到跨年除夕的满屏盛典，粒子密度、尺寸、迸发幅度、顶边装饰饱满度与边框光晕五维联动：

| 档位 | 倍率 | 适用场景 |
| :---: | :---: | :--- |
| **微光** | `0.35×` | 极简轻点缀，零干扰专注阅读与编码 |
| **轻柔** | `0.65×` | 舒缓柔和的日常陪伴氛围 |
| **标准** | `1.00×` | 默认均衡档位，自然融入 DSH 深浅主题 |
| **浓郁** | `1.85×` | 更丰富的落英、飞雪与顶边装饰质感 |
| **盛典** | `2.85×` | 满格节日氛围，高密度礼花、彩灯与澎湃迸发 |

- **打字 & 发送互动**：输入文字时轻风微拂扬起粒子，发送消息时迸发一簇对应季节或节日的绚丽火花。
- **快捷控制面板（视口自适配定位）**：挂接在 `conversation.input.right` 插槽，点击季节徽章或按下 **`Alt + Shift + S`** 随时呼出，支持「自动跟随 / 四季预览 / 10 大节日预览 / 5 档强度 / 3 档渲染性能 / 南北半球 / 独立开关 / 一键试放特效 / 恢复默认」；新会话居中输入框下自动向侧边展开，避免顶部裁切。
- **高性能 & 零打扰工程设计**：
  - 全部发光粒子与晕光采用**离屏精灵缓存**一次烘焙，热路径零 `ctx.shadowBlur` 与零逐帧渐变分配；
  - 内置 3 档渲染性能（`省电 30fps · 1×` / `均衡 60fps · 1.5×`（默认）/ `高刷 120fps · 2×`），自动适配高刷屏限帧，窗口失焦降频，切后台（`document.hidden`）完全停帧；
  - `<canvas>` 独立提升 GPU 合成层且全程 `pointer-events: none`，不拖累父级毛玻璃背景、绝不拦截输入或点击；
  - 自动适配 DSH 深色 / 浅色主题，尊重系统 `prefers-reduced-motion`，卸载或 HMR 热更新时 100% 恢复原始 DOM 样式与事件监听；
  - 纯 ESM（`type: "module"`）、**零第三方运行时依赖**、仅注入必存 `["slots"]` 服务，完整兼容 DSH `0.2.x` 与 `0.3.x`。

---

## 🚀 安装方式

### 方式一：通过 npm 安装（推荐）

```bash
dsh plugin add dsh-seasonal-composer
```

> 💡 提示：pnpm 默认跳过发布不足 24 小时的版本；如需第一时间体验刚发布的新版，请指定明确版本号：
> ```bash
> dsh plugin add dsh-seasonal-composer@1.2.0
> ```

### 方式二：通过 GitHub 安装

```bash
dsh plugin add https://github.com/python3603/dsh-seasonal-composer
```

---

## 🛠️ 本地开发与测试

```bash
# 克隆仓库
git clone https://github.com/python3603/dsh-seasonal-composer.git
cd dsh-seasonal-composer

# 构建客户端 bundle、执行语法校验并运行全部单元测试
npm run check
```

仓库内置了独立的浏览器调试页 [`preview/preview.html`](./preview/preview.html)，使用任意本地静态服务器打开即可脱离宿主直接调试 4 季、10 节、5 档强度与深浅主题效果。

---

## 📄 开源协议

[MIT License](./LICENSE) © 2026 [python3603](https://github.com/python3603)
