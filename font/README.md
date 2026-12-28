# font/

| 文件 | 说明 |
|---|---|
| `LilitaOne-Regular.woff2` | 展示字体 Lilita One（10.7 KB，仅 Latin 子集）。用于标题、分数、金币数字；中文回退到系统字体（PingFang SC / Microsoft YaHei）。 |
| `fonts.css` | `@font-face` 声明，由 `index.html` 以 `<link>` 引入。原来以 base64 内联在 HTML 里（约 14 KB），抽出来单独缓存。 |
| `OFL.txt` | SIL Open Font License 1.1 原文（版权归 Juan Montoreano）。 |

字体栈在 `index.html` 里统一定义为：

```css
font-family: 'LilitaOne', "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif;
```

想换标题字体时只改 `fonts.css` 与这一行，不需要动任何游戏逻辑。
