# 胶片架 Film Shelf

一卷一卷地看冲扫好的胶片照片。

**照片只从你的 Google 云盘读取**：这是一个纯网页，没有服务器，也不在电脑或手机上保存照片或缓存。TIFF 扫描件也能看——用的是 Google 云盘自己生成的预览图，按需要的尺寸取（照片墙约 800 像素，大图 2400 像素，「查看原图」取云盘能给的最大尺寸）。

- **片盒墙**：按冲洗年份分组，每卷用照片做封面；可以按片种筛选
- **照片墙**：点进一卷，照片按原比例铺开，上下滚动，竖拍的自动立正
- **大图**：点任意一张，← → 或手机上左右滑切换，Esc 或返回键关闭
- **信息**：片种、冲洗日期、相机、镜头、地点、备注
- **真实暗盒**：乐凯 C200 按实物画；其他片种是通用暗盒
- **两套主题**：看片台（明亮的暖米色，默认）/ 暗房（暖棕色）；点进一卷后，页面颜色跟着这卷胶片走（`roll.json` 的 `color` 可以改）
- 手机上可以「添加到主屏幕」，像 App 一样全屏打开

## 第一次使用

1. 按 [docs/GOOGLE_SETUP.md](docs/GOOGLE_SETUP.md) 拿一个免费的 Google「OAuth 客户端 ID」（约 10 分钟）
2. 需要 Node.js 20 以上：

   ```bash
   npm install
   npm start
   ```

3. 打开 http://localhost:5173 ，粘贴客户端 ID，用 Google 登录

## 云盘里的文件夹怎么放

在「我的云端硬盘」里建一个 `胶片` 文件夹（名字可以在设置里改），一卷一个子文件夹：

```
胶片/
  2026.11.24-乐凯c200/
    000018820001.tif …
  2026-10-03 Portra400 上海街头/
    01.jpg 02.jpg …
  2025/                              ← 也可以按年份再分一层
    2025-12-21 Gold200 冬至/
```

- 文件夹名按「冲洗日期 片种 标题」，之间用空格、`-` 或 `_` 隔开；片名里有空格时用 `_` 分段，如 `2026-08-19_HP5 Plus 400_京都`
- 日期可以写 `2026-10-03`、`2026.10.03`、`20261003`、`2026-10`
- 黑白（HP5、Tri-X、Delta…）、反转片（Velvia、Provia…）、电影卷（Vision3…）会自动识别
- 帧号取文件名里的数字：`01.jpg`、`R1-12.tif`、冲扫机的 `000018820001.tif`（取最后两位）；`IMG_4567.jpg` 这种按顺序编号

### roll.json（可选）

放在卷文件夹里，补充或覆盖信息，所有字段都可以省略：

```json
{
  "title": "上海街头",
  "film": "乐凯 C200",
  "iso": 200,
  "process": "C-41",
  "developed": "2026-11-24",
  "shotFrom": "2026-11-01",
  "shotTo": "2026-11-20",
  "camera": "Nikon FM2",
  "lens": "50mm f/1.8",
  "location": "上海",
  "lab": "某某冲洗店",
  "notes": "写点什么",
  "cover": "000018820007.tif",
  "color": "#c8892e",
  "frames": {
    "000018820007.tif": { "note": "梧桐树下的咖啡店" },
    "000018820037.tif": { "hidden": true }
  }
}
```

云盘里加了新胶卷后，点页面右上角的「刷新」。

## 在手机上用

手机浏览器要能打开这个网页，所以需要把它放到一个 https 网址上（电脑关着也能看）。最简单的是 GitHub Pages（免费）：

```bash
npm run build      # 生成 dist/ 文件夹
```

把 `dist/` 里的文件上传到一个 GitHub Pages 仓库，然后在 Google 客户端 ID 的「已获授权的 JavaScript 来源」里加上那个网址。手机 Safari 打开 → 分享 → 添加到主屏幕。

## 部署到 aliyun

```bash
./deploy/deploy.sh
```

测试、构建、上传，然后切换到新版本；旧版本保留在服务器的 `dist.old`。网站只监听服务器本机（127.0.0.1:8770），由 Tailscale Serve 提供 https 网址，只有自己的 Tailscale 设备能打开。第一次要做两件事：

1. 在 [Tailscale 后台的 DNS 页面](https://login.tailscale.com/admin/dns) 打开 **HTTPS Certificates**，然后在服务器上运行 `sudo /usr/local/bin/tailscale serve --bg 8770`
2. 把得到的 `https://….ts.net` 网址加进 Google 客户端 ID 的「已获授权的 JavaScript 来源」

## 命令

| 命令 | 作用 |
| --- | --- |
| `npm start` | 在电脑上运行，打开 http://localhost:5173 |
| `npm run build` | 生成可以放到网上的 `dist/` |
| `npm test` | 运行测试 |
