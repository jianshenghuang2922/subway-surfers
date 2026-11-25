/* ============================================================
   云同步层 —— Supabase
   ------------------------------------------------------------
   没填下面的两项时 Cloud.enabled = false，游戏照常玩，
   只是数据只存在本机浏览器里（和以前一样）。

   填法见 SUPABASE_SETUP.md：
     1. 建一个 Supabase 项目（免费额度够用）
     2. SQL Editor 里跑一遍建表脚本
     3. Project Settings → API 里复制 Project URL 和 anon public key 填到下面
   客户端只调三个 rpc 函数（p_register / p_login / p_save），
   表本身对匿名用户完全关闭，别人的存档和密码哈希都读不到。
   ============================================================ */
var Cloud = (function () {
  // ↓↓↓↓↓↓↓ 把这两项换成你自己项目的 ↓↓↓↓↓↓↓
  var SUPA_URL = '';   // 例：https://abcdefghijklm.supabase.co
  var SUPA_KEY = '';   // 例：eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9....
  // ↑↑↑↑↑↑↑ 没填 = 纯本地模式 ↑↑↑↑↑↑↑

  var enabled = !!(SUPA_URL && SUPA_KEY);
  var TIMEOUT = 9000;

  var MSG = {
    off: '未开启云同步',
    net: '网络连不上',
    http: '服务器报错',
    empty: '服务器没返回内容',
    name_taken: '账号已被占用',
    no_user: '账号不存在',
    bad_pass: '密码不对',
    bad_input: '参数不合法'
  };

  function msg(r) {
    if (!r) return '未知错误';
    return MSG[r.err] || (r.detail ? String(r.detail).slice(0, 60) : (r.err || '未知错误'));
  }

  function rpc(fn, body) {
    if (!enabled) return Promise.resolve({ ok: false, err: 'off' });

    var url = SUPA_URL.replace(/\/+$/, '') + '/rest/v1/rpc/' + fn;
    var opt = {
      method: 'POST',
      headers: {
        'apikey': SUPA_KEY,
        'Authorization': 'Bearer ' + SUPA_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body || {})
    };

    // 网络卡住时别让按钮一直转圈
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = 0;
    if (ctrl) {
      opt.signal = ctrl.signal;
      timer = setTimeout(function () { ctrl.abort(); }, TIMEOUT);
    }

    return fetch(url, opt).then(function (res) {
      if (timer) clearTimeout(timer);
      if (!res.ok) {
        return res.text().then(function (t) {
          return { ok: false, err: 'http', status: res.status, detail: t.slice(0, 160) };
        });
      }
      return res.text().then(function (t) {
        var j = null;
        try { j = JSON.parse(t); } catch (e) { j = null; }
        if (!j || typeof j !== 'object') return { ok: false, err: 'empty' };
        return j;
      });
    }).catch(function (e) {
      if (timer) clearTimeout(timer);
      var aborted = e && (e.name === 'AbortError' || /abort/i.test(String(e.message || '')));
      return { ok: false, err: 'net', detail: aborted ? '超时' : String((e && e.message) || e) };
    });
  }

  return {
    enabled: enabled,
    msg: msg,

    // 注册：云端只存 name + hash + 初始存档
    register: function (name, hash, save) {
      return rpc('p_register', { p_name: name, p_hash: hash, p_save: save || {} });
    },

    // 登录：成功时带回云端存档
    login: function (name, hash) {
      return rpc('p_login', { p_name: name, p_hash: hash });
    },

    // 上传存档：hash 当凭证用（没有 token，够用了）
    push: function (name, hash, save) {
      return rpc('p_save', { p_name: name, p_hash: hash, p_save: save || {} });
    }
  };
})();
