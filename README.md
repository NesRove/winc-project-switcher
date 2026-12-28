# Winc Project Switcher

**English** · [简体中文](README.zh-CN.md) · [MIT](LICENSE)

Switch between projects in a single [Winc](https://github.com/DEEIX-AI/Winc) window. Group related projects and choose the order within each group.

<p align="center">
  <img src="docs/screenshots/favorites.png" width="291" alt="Favorite project icons grouped under Studio, Personal, and Labs">
  <img src="docs/screenshots/switch-projects.png" width="291" alt="Switch Projects with a search box and the Studio group expanded">
</p>

## Install

Requires Winc 0.4.0+ and Node.js 18+.

In **Settings → Plugins → Add Plugin**, use this repository’s Git URL, the [plugin folder](plugins/project-switcher/), or a plugin ZIP. Enable **Project Switcher**.

<details>
<summary>Development</summary>

```sh
npm run check
npm test
winc plugin pack plugins/project-switcher -o project-switcher.zip
```

</details>
