# Winc 项目切换器

[English](README.md) · **简体中文** · [MIT](LICENSE)

在同一个 [Winc](https://github.com/DEEIX-AI/Winc) 窗口中切换多个项目，按需分组，自定义组内顺序。

<p align="center">
  <img src="docs/screenshots/favorites.zh-CN.png" width="291" alt="文件树下方按组排列的常用项目图标">
  <img src="docs/screenshots/switch-projects.zh-CN.png" width="291" alt="项目切换面板中的搜索框和已展开的工作室分组">
</p>

## 安装

需要 Winc 0.4.0+ 和 Node.js 18+。

在「设置 → 插件 → 添加插件」中，通过本仓库的 Git 地址、[插件目录](plugins/project-switcher/) 或插件 ZIP 包安装，然后启用「项目切换器」。

<details>
<summary>开发</summary>

```sh
npm run check
npm test
winc plugin pack plugins/project-switcher -o project-switcher.zip
```

</details>
