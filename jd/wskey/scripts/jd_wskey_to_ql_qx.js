/**
 * 京东 wskey 推送到青龙（Quantumult X · 定时任务脚本）
 * 作用：读取 BoxJS/QX $prefs 里的 JD_WSCK 值，通过青龙 OpenAPI 写入并启用。
 *
 * 安全设计：青龙地址 / Client ID / Secret 不写死在脚本里，
 *          改为从 BoxJS 面板读取（键 JDWSKEY_QL_URL / _CID / _SEC）。
 *          因此本脚本可安全放在公开仓库，你的密钥只存在自己的 BoxJS 里。
 *
 * 配置方式（推荐用订阅）：
 *   1. 导入 boxjs.json 订阅，在面板里填青龙地址 / CID / Secret
 *   2. 导入 quanx.conf 订阅，任务自动每 6 小时推送一次
 */

// ========== 手动配置区（可选）==========
// 想像传统脚本那样把青龙信息直接写在这里，就填下面三个值。
// 注意：填在这里 = 密钥写进脚本 = 不能上传公开仓库（别人会看到你的密钥）。
// 留空（推荐）则自动从 BoxJS 面板读取，脚本可安全公开。
var MANUAL_URL = '';   // 例：http://192.168.68.88:5700
var MANUAL_CID = '';   // 例：你的ClientID
var MANUAL_SEC = '';   // 例：你的ClientSecret
// ========================================

var KEY_URL = 'JDWSKEY_QL_URL';
var KEY_CID = 'JDWSKEY_QL_CID';
var KEY_SEC = 'JDWSKEY_QL_SEC';
var BOX_KEY = 'JD_WSCK';

function notify(title, subtitle, content) {
  try { $notify(title, subtitle, content); }
  catch (e) { console.log('[wskey2ql] ' + title + ' ' + subtitle + ': ' + content); }
}

function readBox(key) {
  if (typeof $prefs !== 'undefined' && $prefs.valueForKey) {
    var v = $prefs.valueForKey(key);
    if (v !== null && v !== undefined && v !== '') return v;
  }
  if (typeof $persistentStore !== 'undefined') {
    var p = $persistentStore.read(key);
    if (p !== null && p !== undefined && p !== '') return p;
  }
  return '';
}

function http(method, url, headers, body) {
  return new Promise(function (resolve, reject) {
    var opt = { url: url, method: method, headers: headers || {} };
    if (body !== undefined) opt.body = typeof body === 'string' ? body : JSON.stringify(body);
    if (typeof $task !== 'undefined' && $task.fetch) {
      $task.fetch(opt).then(function (r) {
        var b = r.body || '';
        var d = null;
        try { d = JSON.parse(b); } catch (e) {}
        resolve({ status: r.statusCode || r.status, data: d, raw: b });
      }).catch(reject);
    } else if (typeof $httpClient !== 'undefined') {
      var fn = $httpClient[method.toLowerCase()];
      fn(opt, function (err, resp, b) {
        if (err) return reject(err);
        var d = null;
        try { d = JSON.parse(b); } catch (e) {}
        resolve({ status: resp.status || resp.statusCode, data: d, raw: b });
      });
    } else {
      reject(new Error('当前环境不支持网络请求'));
    }
  });
}

(async function () {
  try {
    // 手动配置区优先；留空则回退到 BoxJS 面板
    var origin = String(MANUAL_URL || readBox(KEY_URL) || '').trim().replace(/\/+$/, '');
    var cid = String(MANUAL_CID || readBox(KEY_CID) || '').trim();
    var sec = String(MANUAL_SEC || readBox(KEY_SEC) || '').trim();

    if (!origin || !cid || !sec) {
      notify('wskey→青龙', '未配置',
        '在脚本顶部手动配置区填写，或在 BoxJS 面板填写青龙地址 / Client ID / Secret');
      $done();
      return;
    }

    var value = readBox(BOX_KEY);
    if (!value || value.indexOf('wskey=') === -1) {
      notify('wskey→青龙', '跳过', 'BoxJS 里 ' + BOX_KEY + ' 还没有值，先用抓包脚本抓一次');
      $done();
      return;
    }

    // 1) 拿 token
    var t = await http('GET', origin + '/open/auth/token?client_id=' +
      encodeURIComponent(cid) + '&client_secret=' + encodeURIComponent(sec));
    if (!t.data || t.data.code !== 200 || !t.data.data || !t.data.data.token) {
      throw new Error('拿 token 失败：' + (t.data ? (t.data.message || JSON.stringify(t.data)) : t.raw));
    }
    var token = t.data.data.token;
    var auth = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };

    // 2) 查 JD_WSCK 是否已存在
    var cur = await http('GET', origin + '/open/envs?searchValue=' + encodeURIComponent(BOX_KEY) + '&size=200', auth);
    var list = (cur.data && cur.data.data) || [];
    var exact = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].name === BOX_KEY) { exact = list[i]; break; }
    }

    // 3) 写入：青龙新版 PUT 要单个对象，POST 要数组
    var saved;
    if (exact) {
      saved = await http('PUT', origin + '/open/envs', auth,
        { id: exact.id, name: BOX_KEY, value: value, remarks: 'QX 抓取自动同步' });
    } else {
      saved = await http('POST', origin + '/open/envs', auth,
        [{ name: BOX_KEY, value: value, remarks: 'QX 抓取自动同步' }]);
    }
    if (!saved.data || saved.data.code !== 200) {
      throw new Error('写入失败：' + (saved.data ? JSON.stringify(saved.data) : saved.raw));
    }

    // 4) 启用（若之前被禁用）
    var id = exact ? exact.id : (saved.data.data && saved.data.data[0] && saved.data.data[0].id);
    if (id) {
      await http('PUT', origin + '/open/envs/enable', auth, [id]);
    }

    notify('wskey→青龙', '成功', BOX_KEY + ' 已写入并启用（' + value.length + ' 字符），转换脚本会自动续期');
  } catch (e) {
    notify('wskey→青龙', '失败', String((e && e.message) || e));
  }

  $done();
})();
