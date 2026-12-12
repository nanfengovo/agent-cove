# Agent Cove · 潮汐天文台

[在线体验 Live demo](https://nanfengovo.github.io/agent-cove/) · [角色图鉴](public/gallery/Ensemble.jpg) · [MIT](LICENSE)

A real-time, interactive Three.js diorama of six agents working together at a seaside observatory. Rotate around the desks, inspect handoffs, and try a human approval step. The static site replays a fictional 90-second case in Chinese. It does not call model APIs or submit job applications.

![Six seats in the observatory](public/gallery/Ensemble.jpg)

## 体验

- 拖动旋转，滚轮缩放。点击左上头像、场景中的工位或按数字键 1–6，试试打字、讲解、回应与环绕。点「工作室」回到总览。
- 桌面端从第 13 秒开始。第 15 秒通义千问质疑吞吐量与等待时间的口径。打开「对话」，到第 23 秒点击「看原始对照」和「采用更正」。展开 AG-UI 事件可查看本地操作回执。
- 选择时间轴上的菱形，查看 DeepSeek 的核实记录、Claude 的改写和后续交接。重播会清除本轮选择。

## 开发与验证

使用 Node.js 22.12+、npm 和支持 WebGL 2 的浏览器。GLB、头像和图鉴已提交，运行页面无需安装 Blender。

```sh
npm ci
npm test
npm run dev -- --port 5199 --strictPort
```

在运行开发服务时，另开终端执行 `npm run gallery` 可用本机 Chrome 重新渲染头像和三视图。生产构建使用相对路径，可将整个 dist 目录部署到静态站点的子目录。

```sh
npm run build
npm run preview -- --port 4173 --strictPort
# In a second terminal, with Chrome installed
npm run smoke
```

## 设计和扩展

| 模块 | 入口 |
| --- | --- |
| 角色造型、动作与材质 | [造型参数](src/cast.js)、[关节动画](src/acting.js)、[三渲二](src/toon.js) |
| 天文台、海面与工位 | [场景](src/studio.js)、[海面](src/ocean.js)、[工位](src/desks.js) |
| 镜头与遮挡 | [构图](src/framing.js)、[名牌](src/labels.js) |
| 多角色交接 | [时间线](src/simulation.js)、[AG-UI 事件](src/traces.js)、[A2UI 证据卡](src/evidence.js) |

修改协作案例时，从 simulation.js 的 step 和 send 开始。每条交接产生一组收发记录和一条飞线，traces.js 为交接提供台词并用 AG-UI schema 验证事件。确认操作仅更新内存中的模拟草稿。展示的角色是可视化席位，名称用于说明示例分工，不代表供应商背书。

### 重建模型

以下命令使用 Blender 5.3.1。模型以层级节点驱动，头部和身体分别导出。着色与动作由浏览器实时计算。重新生成后请更新图鉴，并重新构建站点。

```sh
blender -b --factory-startup --python-exit-code 1 -P art/crew.py -- --blend
blender -b --factory-startup --python-exit-code 1 -P tools/terrace.py
```

公开版包含独立设计的天文台成员、由这些模型渲染的头像和虚构案例。项目代码与自制模型按 MIT 提供。海岸线取自 Natural Earth 公共领域数据。依赖声明见 [Three.js](THREE-LICENSE.txt) 和 [第三方声明](THIRD_PARTY_NOTICES.txt)。
