# Note Full Stack

一个 Git 仓库中包含 Vue 3 笔记前端和 Koa / MySQL API。前端统一请求同源 `/api`：开发时由 Vite 转发，生产时由 Koa 同时提供 API 和前端静态文件。

## 本地运行

需要 Node.js 22.18+（22.x 或 24+）、npm 和 MySQL 8。先在 MySQL 创建名为 `notes` 的数据库（或在 `DB_NAME` 指定其他库），为应用配置专用账号，再导入表结构：

```sh
mysql -h 127.0.0.1 -u YOUR_DB_ADMIN -p notes < backend/sql/schema.sql
```

运行时数据库账号只需对 `notes` 库有 `SELECT`、`INSERT`、`UPDATE` 权限。

```sh
cp backend/.env.example backend/.env
# 编辑 backend/.env，填写 DB_USER 和 DB_PASSWORD 等本机配置
npm ci
npm run dev
```

打开终端显示的 Vite 地址（默认 `http://localhost:5173`）。API 默认监听 `127.0.0.1:3003`，`GET /api/health` 可检查进程是否在线。如修改 API 端口，复制 `frontend/.env.example` 为 `frontend/.env` 并更新 `API_PROXY_TARGET`。

## 构建与运行

```sh
npm run build
npm start
```

访问 `http://127.0.0.1:3003`。对外部署时建议由反向代理提供 HTTPS；不要公开暴露开发模式。微信支付不影响笔记功能，未配置 `WXPAY_*` 时支付接口默认关闭。

## 验证

对使用临时数据库的运行实例执行 `npm run test:smoke`，可验证注册、登录和笔记增删改查。也可用 `TEST_BASE_URL` 指定开发服务器地址以同时测试 Vite 代理。该测试会写入测试数据，请勿对生产数据库运行。

## 迁移来源

- 前端：`gongsikai1/note@e14082d6df615a921b98fcd8e52284b692d07a5a`
- 后端：`gongsikai1/note-api@2d5ed320cffa60fdbf8aa14d2ee7add97b381796`

合并仓库导入清理后的代码快照，不包含原始 Git 历史、数据库备份数据或硬编码凭据。请通过安全渠道迁移已有数据；若旧仓库中出现过有效的数据库或支付凭据，应轮换它们。
