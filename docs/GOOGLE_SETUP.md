# 获取 Google「OAuth 客户端 ID」

胶片架是一个纯网页，要读你的 Google 云盘，需要一个属于你自己的「客户端 ID」。这是免费的，大约 10 分钟，只需要做一次。

> 整个过程都在你自己的 Google 账号里操作。客户端 ID 不是密码，可以放心填进胶片架；不要把任何「客户端密钥 (client secret)」发给别人，胶片架也用不到它。

## 1. 新建项目

1. 打开 <https://console.cloud.google.com/>，用存胶片的那个 Google 账号登录
2. 左上角项目下拉框 → **新建项目**，名字随便填（例如 `film-shelf`）→ 创建，创建好后切换到这个项目

## 2. 打开 Google Drive API

左侧菜单 **API 和服务 → 库**，搜索 **Google Drive API** → 启用

## 3. 配置登录页面（Google Auth Platform）

左侧菜单 **API 和服务 → OAuth 同意屏幕**（新版界面叫 **Google Auth Platform**），点「开始」：

1. **应用信息**：应用名称填 `胶片架`，用户支持邮箱选你自己
2. **受众群体**：选 **外部 (External)**
3. **联系信息**：填你自己的邮箱 → 完成
4. 进入 **受众群体 (Audience)** 页面 → **测试用户 → 添加用户**，填你自己的 Google 邮箱。
   应用保持「测试」状态就好，只有测试用户能登录，正好只给你自己用
5. 进入 **数据访问 (Data Access)** → **添加或移除范围**，勾选 `.../auth/drive.readonly`（查看并下载您的所有 Google 云端硬盘文件）→ 保存

## 4. 创建客户端 ID

**Google Auth Platform → 客户端 (Clients) → 创建客户端**：

- 应用类型：**Web 应用**
- 名称：随便
- **已获授权的 JavaScript 来源**，添加：
  - `http://localhost:5173`（在电脑上运行时用）
  - 以后放到网上时，再加上那个地址，例如 `https://你的用户名.github.io`
- 「已获授权的重定向 URI」不用填

点创建，复制显示的 **客户端 ID**（形如 `123456789-xxxx.apps.googleusercontent.com`）。

## 5. 填进胶片架

打开胶片架，第一次会出现「连接 Google 云盘」页面，把客户端 ID 粘贴进去，文件夹名默认是 `胶片` → 保存 → 用 Google 登录。

登录时 Google 会提示「Google 尚未验证此应用」，因为这是你自己建的应用：点 **继续** 即可。

> 也可以在项目根目录建一个 `.env.local`，写一行 `VITE_GOOGLE_CLIENT_ID=你的客户端ID`，这样换设备就不用再填。

## 常见问题

| 提示 | 原因 |
| --- | --- |
| `redirect_uri_mismatch` / `origin_mismatch` | 当前网址没加进「已获授权的 JavaScript 来源」，注意 `http`/`https` 和端口要完全一致 |
| `Error 403: access_denied`，提示 has not completed the Google verification process | 你的邮箱没加进「测试用户」：Google Auth Platform → 受众群体 (Audience) → 测试用户 → 添加你自己的邮箱 |
| 没找到名为「胶片」的文件夹 | 在设置里改成云盘里实际的文件夹名 |
| 登录已过期 | Google 的登录每小时过期一次，点「重新登录」即可 |
