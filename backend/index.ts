const Koa = require('koa') as typeof import('koa');
const Router = require('@koa/router') as typeof import('@koa/router');
const serve = require('koa-static') as typeof import('koa-static');
const { randomUUID: uuidv4 } = require('node:crypto') as typeof import('node:crypto');
const { existsSync, createReadStream, readFileSync } = require('node:fs') as typeof import('node:fs');
const { resolve } = require('node:path') as typeof import('node:path');
const { createPool } = require('mysql2/promise') as typeof import('mysql2/promise');
const { koaBody } = require('koa-body') as typeof import('koa-body');

const app = new Koa();
const router = new Router();
const pool = createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'notes_app',
  password: process.env.DB_PASSWORD,
  socketPath: process.env.DB_SOCKET_PATH,
  database: process.env.DB_NAME || 'notes',
  charset: 'utf8mb4',
  connectTimeout: 5000,
});

const mysqlQuery = async (sql: string, ...params: string[]) => {
  const [data] = await pool.execute<import('mysql2').RowDataPacket[]>(sql, params);
  return { status: 0, data };
};

const resInfo = {
  userNotLogin: () => JSON.stringify({ status: -1, data: [], msg: '用户未登录' }, null, 2),
  userAlreadyExists: () => JSON.stringify({ status: -1, data: [], msg: '用户已存在' }, null, 2),
  ziduanCannotEmpty: (ziduan) => JSON.stringify({ status: -1, data: [], msg: `${ziduan}不能为空` }, null, 2),
}

// Preserve the URL-encoded storage format used by the original app.
const wellFormed = (value: string) => value.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '\uFFFD');
const encodeValue = (data: unknown) => encodeURIComponent(wellFormed(String(data ?? '')));

type NoteFields = { content: string; title: string | null; tags: string | null };
const failure = (msg: string) => ({ status: -1, data: [], msg });

function noteFields(body: Record<string, unknown>): NoteFields | string {
  if (typeof body.content !== 'string' || !body.content.trim() || body.content.length > 50_000) return '正文须为 1–50000 字符';
  if (body.title != null && (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 72)) return '标题须为 1–72 字符';
  if (body.tags != null && (!Array.isArray(body.tags) || body.tags.length > 8 || !body.tags.every(t => typeof t === 'string' && t.trim().length > 0 && t.trim().length <= 18))) return '最多 8 个标签，每个不超过 18 字符';
  // Keep the original content format so legacy notes and clients continue working.
  const content = encodeValue(body.content);
  return { content, title: typeof body.title === 'string' ? wellFormed(body.title.trim()) : null,
    tags: Array.isArray(body.tags) ? JSON.stringify([...new Set(body.tags.map(t => wellFormed(t.trim())))]) : null };
}

async function noteOwner(ctx: import('koa').Context, target: unknown) {
  const token = ctx.get('token');
  const session = token && (await mysqlQuery(
    'select login.user_uuid, user.role from login join user on user.uuid = login.user_uuid where login.uuid = ? and user.is_delete = 0 limit 1',
    token,
  )).data[0];
  if (!session) { ctx.status = 401; ctx.body = failure('用户未登录'); return null; }
  // Existing administrator clients may explicitly select an owner; a normal account cannot.
  return session.role === 1 && typeof target === 'string' && target ? target : String(session.user_uuid);
}

router.get('/api/health', async (ctx) => {
  await pool.query('select title, tags, starred from note limit 0');
  ctx.body = { status: 0, data: { ready: true } };
});

router.get('/api/note/list', async (ctx) => {
  const owner = await noteOwner(ctx, ctx.query.user_uuid);
  if (owner) ctx.body = await mysqlQuery('select * from note where user_uuid = ? and is_delete = 0 order by update_time desc, id desc', owner);
});

router.post('/api/note/add', async (ctx) => {
  const body = ctx.request.body ?? {};
  const owner = await noteOwner(ctx, body.user_uuid);
  if (!owner) return;
  const fields = noteFields(body);
  if (typeof fields === 'string') { ctx.status = 400; ctx.body = failure(fields); return; }
  const uuid = uuidv4();
  await pool.execute('insert into note (uuid, user_uuid, content, title, tags) values (?, ?, ?, ?, ?)',
    [uuid, owner, fields.content, fields.title ?? '', fields.tags]);
  ctx.body = { status: 0, data: { uuid } };
});

function noteId(ctx: import('koa').Context) {
  const uuid = ctx.request.body?.uuid;
  if (typeof uuid === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(uuid)) return uuid;
  ctx.status = 400; ctx.body = failure('笔记编号无效'); return null;
}

async function updateNote(ctx: import('koa').Context, sql: string, params: (string | number | null)[], owner: string, uuid: string) {
  const [result] = await pool.execute<import('mysql2').ResultSetHeader>(sql, [...params, owner, uuid]);
  if (!result.affectedRows) { ctx.status = 404; ctx.body = failure('找不到这条笔记'); return; }
  ctx.body = { status: 0, data: { uuid } };
}

router.post('/api/note/modify', async (ctx) => {
  const body = ctx.request.body ?? {};
  const owner = await noteOwner(ctx, body.user_uuid);
  if (!owner) return;
  const uuid = noteId(ctx);
  if (!uuid) return;
  const fields = noteFields(body);
  if (typeof fields === 'string') { ctx.status = 400; ctx.body = failure(fields); return; }
  await updateNote(ctx, 'update note set content = ?, title = coalesce(?, title), tags = coalesce(?, tags), update_time = current_timestamp where user_uuid = ? and uuid = ? and is_delete = 0',
    [fields.content, fields.title, fields.tags], owner, uuid);
});

router.post('/api/note/star', async (ctx) => {
  const body = ctx.request.body ?? {};
  const owner = await noteOwner(ctx, body.user_uuid);
  if (!owner) return;
  const uuid = noteId(ctx);
  if (!uuid) return;
  if (typeof body.starred !== 'boolean') { ctx.status = 400; ctx.body = failure('星标参数无效'); return; }
  await updateNote(ctx, 'update note set starred = ? where user_uuid = ? and uuid = ? and is_delete = 0', [Number(body.starred)], owner, uuid);
});

router.post('/api/note/del', async (ctx) => {
  const owner = await noteOwner(ctx, ctx.request.body?.user_uuid);
  if (!owner) return;
  const uuid = noteId(ctx);
  if (!uuid) return;
  await updateNote(ctx, 'update note set is_delete = 1 where user_uuid = ? and uuid = ? and is_delete = 0', [], owner, uuid);
});

router.post('/api/user/add', async (ctx) => {
  const uuid = uuidv4();
  const { name, pass } = ctx.request.body;
  if (!name) {
    ctx.body = resInfo.ziduanCannotEmpty('name');
    return;
  }
  if (!pass) {
    ctx.body = resInfo.ziduanCannotEmpty('pass');
    return;
  }
  const checkIsUserExists = await mysqlQuery(`select * from user where name = ? and is_delete = 0 and role = 2;`, encodeValue(name));
  if (checkIsUserExists.data.length) {
    ctx.body = resInfo.userAlreadyExists();
    return;
  }
  const result = await mysqlQuery(`insert into user ( uuid, name, pass ) values ( ?, ?, ?  );`, encodeValue(uuid), encodeValue(name), encodeValue(pass));
  ctx.body = JSON.stringify(result, null, 2);
});

router.post('/api/user/del', async (ctx) => {
  const login_uuid = ctx.request.headers.token;
  const { uuid: uuid_from_body } = ctx.request.body;
  if (!login_uuid) {
    ctx.body = resInfo.userNotLogin();
    return;
  }
  const loginResult = await mysqlQuery(`select login.user_uuid from login join user on user.uuid = login.user_uuid where login.uuid = ? and user.is_delete = 0 limit 1;`, encodeValue(login_uuid));
  const user_uuid = loginResult.data[0]?.user_uuid;
  if (!user_uuid) {
    ctx.body = resInfo.userNotLogin();
    return;
  }
  const loginResultRole = await mysqlQuery(`select role from user where uuid = ? and is_delete = 0;`, encodeValue(user_uuid));
  const role = loginResultRole.data[0]?.role;
  if (role === 1) {
    const result = await mysqlQuery(`update user set is_delete = 1 where uuid = ?;`, encodeValue(uuid_from_body));
    ctx.body = JSON.stringify(result, null, 2);
    return;
  }
  ctx.body = resInfo.userNotLogin();
});

router.post('/api/user/modify', async (ctx) => {
  const { pass } = ctx.request.body;
  if (!pass) {
    ctx.body = resInfo.ziduanCannotEmpty('pass');
    return;
  }
  const login_uuid = ctx.request.headers.token;
  const { uuid: uuid_from_body } = ctx.request.body;
  if (!login_uuid) {
    ctx.body = resInfo.userNotLogin();
    return;
  }
  const loginResult = await mysqlQuery(`select login.user_uuid from login join user on user.uuid = login.user_uuid where login.uuid = ? and user.is_delete = 0 limit 1;`, encodeValue(login_uuid));
  const user_uuid = loginResult.data[0]?.user_uuid;
  if (!user_uuid) {
    ctx.body = resInfo.userNotLogin();
    return;
  }
  if (!uuid_from_body) {
    ctx.body = resInfo.ziduanCannotEmpty('uuid');
    return;
  }
  const prevPassResult = await mysqlQuery(`select * from login where uuid = ?`, encodeValue(login_uuid));
  if (!(prevPassResult.data.length)) {
    ctx.body = { status: -1, data: '', msg: 'token无效' }
    return;
  }
  const loginResultRole = await mysqlQuery(`select role from user where uuid = ? and is_delete = 0;`, encodeValue(user_uuid));
  const role = loginResultRole.data[0]?.role;
  if (role === 1) {
    const result = await mysqlQuery(`update user set pass = ? where uuid = ?;`, encodeValue(pass), encodeValue(uuid_from_body));
    ctx.body = JSON.stringify(result, null, 2);
    return;
  }
  ctx.body = resInfo.userNotLogin();
});

router.get('/api/user/list', async (ctx) => {
  const login_uuid = ctx.request.headers.token;
  if (!login_uuid) {
    ctx.body = resInfo.userNotLogin();
    return;
  }
  const loginResult = await mysqlQuery(`select login.user_uuid from login join user on user.uuid = login.user_uuid where login.uuid = ? and user.is_delete = 0 limit 1;`, encodeValue(login_uuid));
  const user_uuid = loginResult.data[0]?.user_uuid;
  if (!user_uuid) {
    ctx.body = resInfo.userNotLogin();
    return;
  }

  const loginResultRole = await mysqlQuery(`select role from user where uuid = ? and is_delete = 0;`, encodeValue(user_uuid));
  const role = loginResultRole.data[0]?.role;
  if (role === 1) {
    const result = await mysqlQuery(`select id, uuid, name, role, is_delete, create_time, update_time from user where is_delete = 0 and role = 2 order by id desc;`);
    ctx.body = JSON.stringify(result, null, 2);
    return;
  }
  ctx.body = resInfo.userNotLogin();
});

router.get('/api/user/name', async (ctx) => {
  const login_uuid = ctx.request.headers.token;
  if (!login_uuid) {
    ctx.body = resInfo.userNotLogin();
    return;
  }
  const loginResult = await mysqlQuery(`select login.user_uuid from login join user on user.uuid = login.user_uuid where login.uuid = ? and user.is_delete = 0 limit 1;`, encodeValue(login_uuid));
  const user_uuid = loginResult.data[0]?.user_uuid;
  if (!user_uuid) {
    ctx.body = resInfo.userNotLogin();
    return;
  }
  const result = await mysqlQuery(`select name from user where uuid = ? and is_delete = 0;`, encodeValue(user_uuid));
  ctx.body = JSON.stringify({ status: 0, data: {
    name: result.data[0].name
  }}, null, 2);
});

router.post('/api/user/login', async (ctx) => {
  const uuid = uuidv4();
  const { name, pass } = ctx.request.body;
  if (!name) {
    ctx.body = resInfo.ziduanCannotEmpty('name');
    return;
  }
  if (!pass) {
    ctx.body = resInfo.ziduanCannotEmpty('pass');
    return;
  }
  const checkLogin = await mysqlQuery(`select * from user where name = ? and pass = ? and role = 2 and is_delete = 0`, encodeValue(name), encodeValue(pass));
  if ( !checkLogin.data.length ) {
    ctx.body = JSON.stringify({
      status: -1,
      data: [],
      msg: '用户名或密码错误'
    }, null, 2);
    return;
  }
  await mysqlQuery(`insert into login ( uuid, user_uuid ) values ( ?, ? );`, encodeValue(uuid), encodeValue(checkLogin.data[0].uuid));
  ctx.set('token', uuid);
  ctx.body = JSON.stringify({
    status: 0,
    data: {
      token: uuid
    },
    msg: ''
  }, null, 2);
});

router.post('/api/user/login/admin', async (ctx) => {
  const uuid = uuidv4();
  const { name, pass } = ctx.request.body;
  if (!name) {
    ctx.body = resInfo.ziduanCannotEmpty('name');
    return;
  }
  if (!pass) {
    ctx.body = resInfo.ziduanCannotEmpty('pass');
    return;
  }
  const checkLogin = await mysqlQuery(`select * from user where role = 1 and name = ? and pass = ? and is_delete = 0`, encodeValue(name), encodeValue(pass));
  if ( !checkLogin.data.length ) {
    ctx.body = JSON.stringify({
      status: -1,
      data: [],
      msg: '用户名或密码错误'
    }, null, 2);
    return;
  }
  await mysqlQuery(`insert into login ( uuid, user_uuid ) values ( ?, ? );`, encodeValue(uuid), encodeValue(checkLogin.data[0].uuid));
  ctx.set('token', uuid);
  ctx.body = JSON.stringify({
    status: 0,
    data: {
      token: uuid
    },
    msg: ''
  }, null, 2);
});

router.get('/api/login/list', async (ctx) => {
  const login_uuid = ctx.request.headers.token;
  if (!login_uuid) {
    ctx.body = resInfo.userNotLogin();
    return;
  }
  const loginResult = await mysqlQuery(`select login.user_uuid from login join user on user.uuid = login.user_uuid where login.uuid = ? and user.is_delete = 0 limit 1;`, encodeValue(login_uuid));
  const user_uuid = loginResult.data[0]?.user_uuid;
  if (!user_uuid) {
    ctx.body = resInfo.userNotLogin();
    return;
  }
  const loginResultRole = await mysqlQuery(`select role from user where uuid = ? and is_delete = 0;`, encodeValue(user_uuid));
  const role = loginResultRole.data[0]?.role;
  if (!role) {
    ctx.body = resInfo.userNotLogin();
    return;
  }
  const result = await mysqlQuery(`select * from login where user_uuid = ? order by id desc;`, encodeValue(user_uuid));
  ctx.body = JSON.stringify(result, null, 2);
});

router.post('/api/pay/add', async (ctx) => {
  const {
    WXPAY_APP_ID: appid,
    WXPAY_MCH_ID: mchid,
    WXPAY_CERT_SERIAL: serial_no,
    WXPAY_API_V3_KEY: apiv3_private_key,
    WXPAY_NOTIFY_URL: notify_url,
    WXPAY_PRIVATE_KEY_PATH: privateKeyPath,
  } = process.env;
  if (!appid || !mchid || !serial_no || !apiv3_private_key || !notify_url || !privateKeyPath) {
    ctx.status = 503;
    ctx.body = { status: -1, data: {}, msg: '微信支付未配置' };
    return;
  }
  const uuid = uuidv4();
  const login_uuid = ctx.request.headers.token;
  const { user_uuid: user_uuid_from_body } = ctx.request.body;
  const { desc, amount } = ctx.request.body;
  if (!login_uuid) {
    ctx.body = resInfo.userNotLogin();
    return;
  }
  const { content } = ctx.request.body;
  if (!desc) {
    ctx.body = resInfo.ziduanCannotEmpty('desc');
    return;
  }

  if (!amount) {
    ctx.body = resInfo.ziduanCannotEmpty('amount');
    return;
  }

  const loginResult = await mysqlQuery(`select login.user_uuid from login join user on user.uuid = login.user_uuid where login.uuid = ? and user.is_delete = 0 limit 1;`, encodeValue(login_uuid));
  const user_uuid = loginResult.data[0]?.user_uuid;
  if (!user_uuid) {
    ctx.body = resInfo.userNotLogin();
    return;
  }
  const loginResultRole = await mysqlQuery(`select role from user where uuid = ? and is_delete = 0;`, encodeValue(user_uuid));
  const role = loginResultRole.data[0]?.role;
  if (role === 1) {
    const result = await mysqlQuery(`insert into note ( uuid, user_uuid, content ) values ( ?, ?, ? );`, encodeValue(uuid), encodeValue(user_uuid_from_body), encodeValue(content));
    ctx.body = JSON.stringify(result, null, 2);
    return;
  }
  const Payment = require('wxpay-v3');
  const payment = new Payment({
    appid,
    mchid,
    serial_no,
    apiv3_private_key,
    notify_url,
    private_key: readFileSync(privateKeyPath, 'utf8'),
  });
  const result = await mysqlQuery(`insert into note ( uuid, user_uuid, content ) values ( ?, ?, ? );`, encodeValue(uuid), encodeValue(user_uuid), encodeValue(content));

  const resultPay = await payment.native({
    description: desc,
    out_trade_no:Date.now().toString(),
    amount:{
        total: +amount
    }
  })

  ctx.body = JSON.stringify({ status: 0, data: JSON.parse(resultPay.data || "{}"), msg: '' }, null, 2);
});

const requestRecords = new Map<string, { count: number; start: number }>();
const windowMs = 60_000;
const development = process.argv.includes('--development');

app.use(async (ctx, next) => {
  try {
    await next();
  } catch (error) {
    ctx.status = error.status || 500;
    ctx.body = { status: -1, data: [], msg: ctx.status >= 500 ? '服务器暂时不可用' : '请求无效' };
    if (ctx.status >= 500) console.error('API error:', error.code || error.name || 'Unknown error');
  }
});

app.use(async (ctx, next) => {
  if (ctx.path !== '/api' && !ctx.path.startsWith('/api/')) return next();
  if (!development && ctx.path !== '/api/health') {
    const now = Date.now();
    for (const [key, record] of requestRecords) {
      if (now - record.start >= windowMs) requestRecords.delete(key);
    }
    const authRequest = ctx.path.startsWith('/api/user/login') || ctx.path === '/api/user/add';
    const key = `${authRequest ? 'auth' : 'api'}:${ctx.ip}`;
    const record = requestRecords.get(key) ?? { count: 0, start: now };
    requestRecords.set(key, record);
    if (++record.count > (authRequest ? 15 : 120)) {
      ctx.status = 429;
      ctx.body = { status: -1, data: {}, msg: '请求过于频繁，请稍后再试' };
      return;
    }
  }
  await next();
  if (ctx.status === 404 && ctx.body == null) {
    ctx.body = { status: -1, data: [], msg: '接口不存在' };
    ctx.status = 404;
  }
});

app.use(koaBody()).use(router.routes()).use(router.allowedMethods());

const frontendDir = resolve(process.cwd(), '../frontend/dist');
const frontendIndex = resolve(frontendDir, 'index.html');
if (!development && existsSync(frontendIndex)) {
  const serveFrontend = serve(frontendDir);
  app.use(async (ctx, next) => {
    if (ctx.path === '/api' || ctx.path.startsWith('/api/')) return next();
    await serveFrontend(ctx, next);
    if (ctx.status === 404 && (ctx.method === 'GET' || ctx.method === 'HEAD') &&
        ctx.get('accept').includes('text/html')) {
      ctx.type = 'html';
      ctx.body = createReadStream(frontendIndex);
    }
  });
}

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3003);
app.listen(port, host, () => console.log(`API listening at http://${host}:${port}`));
