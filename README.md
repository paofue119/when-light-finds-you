# When Light Finds You · 当光为你而来

**Aquamarine Starlight** 是一份为 2026 年圣诞贺卡创作的互动三维微电影。输入姓名后，观众跟随一颗星光穿过约 40 秒的旅程，看青绿星尘编织成圣诞树，收下由 Wen Zitong 署名的专属祝福。

![青绿星尘圣诞树与专属祝福](artifacts/film/desktop.png)

## 作品体验

电影以七段镜头呈现星光苏醒、穿梭、汇聚、编织和揭晓。八层粒子枝叶缓慢流动，冰晶星辰点亮后，光波沿树身向下传播。原创配乐贯穿镜头，结尾可以继续环绕欣赏、缩放或重播。作品支持手机触摸和电脑操作，姓名只用于当前页面的题字。

| 冰晶星辰近景 | 手机竖屏 |
| --- | --- |
| ![树顶星辰的冰晶轮廓](artifacts/film/05-the-star.png) | ![手机竖屏中的中文专属祝福](artifacts/film/portrait.png) |

## 使用与复现

使用 Node.js 20.19 或更新的 20.x 版本，或 Node.js 22.12 及以上版本。克隆仓库并启动开发服务。

```bash
git clone https://github.com/paofue119/when-light-finds-you.git
cd when-light-finds-you
npm ci
npm run dev
```

打开终端显示的地址，输入姓名并点击 **Begin your journey**。影片可以静音、跳过或重播。在欣赏模式下，用鼠标或单指拖动环绕，用滚轮或双指捏合缩放。

```bash
npm run build
npm run preview
```

构建将生成 `dist/` 下的静态网站，可用任意静态服务器托管。安装 Chrome 后可以运行 `npm run verify`，实际播放影片并检查姓名、配乐、视口、重播和 WebGL 降级。

## 仓库结构

| 路径 | 内容 |
| --- | --- |
| `src/` | Vite、TypeScript、Three.js、GLSL 和 GSAP 实现场景、粒子、镜头、交互和音乐控制 |
| `public/` | 原创配乐、静帧降级画面和字体许可 |
| `deploy/` | 贺卡当前发布版本对应的单文件成品 |
| `dist/` | 随仓库保存的分文件构建 |
| `artifacts/card/` | 二维码、贺卡正反面和换码后的海报 |
| `artifacts/film/`、`artifacts/phase-1/` | 影片实拍和艺术原型截图 |
| `docs/`、`scripts/` | 设计文档、测试脚本和原创配乐生成脚本 |

可从[美术方向](docs/ART_DIRECTION.md)和[七段分镜](docs/STORYBOARD.md)了解设计，也可以在[开发计划](docs/DEVELOPMENT.md)中查看模块分工。
