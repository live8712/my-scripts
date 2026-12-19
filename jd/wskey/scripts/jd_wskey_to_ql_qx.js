/**
 * 京东 wskey 推送到青龙（Quantumult X · 定时任务脚本）
 * 作用：读取 BoxJS/QX $prefs 里的 JD_WSCK 值，通过青龙 OpenAPI 写入并启用。
 *
 * 安全设计：青龙地址 / Client ID / Secret 从 BoxJS 面板读取
 *          （键 JDWSKEY_QL_URL / JDWSKEY_QL_CID / JDWSKEY_QL_SEC）。
 */

var MANUAL_URL = '';
var MANUAL_CID = '';
var MANUAL_SEC = '';

var KEY_URL = 'JDWSKEY_QL_URL';
var KEY_CID = 'JDWSKEY_QL_CID';
var KEY_SEC = 'JDWSKEY_QL_SEC';
var BOX_KEY = 'JD_WSCK';

function errMsg(e) {
  if (!e) return '未知错误';
  if (typeof e === 'string') return e;
  if (e.message) return e.message;
  if (e.error) return String(e.error);
  try { return JSON.stringify(e); } catch (_) { return String(e); }
}

function notify(title, subtitle, content) {
  console.log('[wskey2ql] ' + title + ' | ' + subtitle + ' | ' + content);
  try { $notify(title, subtitle, content); } catch (e) {}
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
      // QX $task.fetch 需用 .then(onOk, onErr) 二参形式
      $task.fetch(opt).then(
        function (r) {
          var b = r.body || '';
          var d = null;
          try { d = JSON.parse(b); } catch (e) {}
          resolve({ status: r.statusCode || r.status, data: d, raw: b });
        },
        function (reason) {
          reject(new Error('请求失败(' + method + ' ' + url.split('?')[0] + '): ' + errMsg(reason)));
        }
      );
    } else if (typeof $httpClient !== 'undefined') {
      var fn = $httpClient[method.toLowerCase()];
      fn(opt, function (err, resp, b) {
        if (err) return reject(new Error(errMsg(err)));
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
  console.log('[wskey2ql] start');
  try {
    var origin = String(MANUAL_URL || readBox(KEY_URL) || '').trim().replace(/\/+$/, '');
    var cid = String(MANUAL_CID || readBox(KEY_CID) || '').trim();
    var sec = String(MANUAL_SEC || readBox(KEY_SEC) || '').trim();

    if (!origin || !cid || !sec) {
      notify('wskey→青龙', '未配置',
        'BoxJS 未读取到青龙配置（URL=' + (!!origin) + ' CID=' + (!!cid) + ' SEC=' + (!!sec) + '），请检查 BoxJS 面板并点保存');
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
    console.log('[wskey2ql] auth -> ' + origin);
    var t = await http('GET', origin + '/open/auth/token?client_id=' +
      encodeURIComponent(cid) + '&client_secret=' + encodeURIComponent(sec));
    if (!t.data || t.data.code !== 200 || !t.data.data || !t.data.data.token) {
      throw new Error('拿 token 失败(HTTP ' + t.status + ')：' + (t.data ? (t.data.message || JSON.stringify(t.data)) : t.raw));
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

    // 3) 写入
    var saved;
    if (exact) {
      var existId = exact.id !== undefined ? exact.id : exact._id;
      var putBody = exact.id !== undefined
        ? { id: existId, name: BOX_KEY, value: value, remarks: 'QX 抓取自动同步' }
        : { _id: existId, name: BOX_KEY, value: value, remarks: 'QX 抓取自动同步' };
      saved = await http('PUT', origin + '/open/envs', auth, putBody);
    } else {
      saved = await http('POST', origin + '/open/envs', auth,
        [{ name: BOX_KEY, value: value, remarks: 'QX 抓取自动同步' }]);
    }
    if (!saved.data || saved.data.code !== 200) {
      throw new Error('写入失败(HTTP ' + saved.status + ')：' + (saved.data ? JSON.stringify(saved.data) : saved.raw));
    }

    // 4) 启用（若之前被禁用）
    var id = exact
      ? (exact.id !== undefined ? exact.id : exact._id)
      : (saved.data.data && saved.data.data[0] && (saved.data.data[0].id !== undefined ? saved.data.data[0].id : saved.data.data[0]._id));
    var enableInfo = '未获取到ID';
    if (id !== undefined && id !== null) {
      var en = await http('PUT', origin + '/open/envs/enable', auth, [id]);
      if (en.data && en.data.code === 200) {
        enableInfo = '已启用(id=' + id + ')';
      } else {
        enableInfo = '启用返回异常: ' + (en.data ? JSON.stringify(en.data) : en.raw);
      }
    }

    notify('wskey→青龙', '成功', BOX_KEY + ' 已写入且' + enableInfo + '（' + value.length + ' 字符）');
  } catch (e) {
    notify('wskey→青龙', '失败', errMsg(e));
  }

  $done();
})();
