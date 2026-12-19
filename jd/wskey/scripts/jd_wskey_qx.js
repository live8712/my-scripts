/**
 * 京东 wskey 抓取脚本（Quantumult X · rewrite 脚本）
 * 作用：从京东 APP 请求头 Cookie 中提取 pin + wskey，
 *      写入 BoxJS / QX 的 $prefs（键 JD_WSCK），供推送脚本同步到青龙。
 *
 * 本脚本不含任何密钥，可安全放在公开仓库。
 */

(function () {
  'use strict';

  var KEY = 'JD_WSCK';
  var TIME_KEY = 'JD_WSCK_TIME';
  var LAST_PIN_KEY = 'JD_WSCK_LAST_PIN';

  function notify(subtitle, content) {
    console.log('[jd_wskey] ' + subtitle + ' | ' + content);
    try {
      $notify('京东 wskey', subtitle, content);
    } catch (e) {}
  }

  function done() {
    try { $done({}); } catch (e) {}
  }

  if (typeof $request === 'undefined') {
    notify('环境不对', '此脚本需在 QX 的 rewrite 规则中运行');
    done();
    return;
  }

  try {
    var headers = $request.headers || {};
    var cookie = headers.Cookie || headers.cookie || headers.COOKIE || '';
    if (!cookie) { done(); return; }

    var mWskey = cookie.match(/(?:^|;\s*)wskey=([^;]+)/i);
    var mPin = cookie.match(/(?:^|;\s*)(?:pt_)?pin=([^;]+)/i);

    // 缓存 pt_pin / pin（部分带 wskey 的请求可能不含 pin，可跨请求自动补齐）
    if (mPin && mPin[1].trim()) {
      $prefs.setValueForKey(mPin[1].trim(), LAST_PIN_KEY);
    }

    if (!mWskey) { done(); return; }

    var wskey = mWskey[1].trim();
    var pin = (mPin && mPin[1].trim()) || ($prefs.valueForKey(LAST_PIN_KEY) || '').trim();
    if (!pin) {
      notify('抓到 wskey 但缺 pin', '请先刷新一下京东“我的”页面后再试');
      done();
      return;
    }

    // pin 若是中文需转成 URL 编码；先解码再编码，保证幂等
    try { pin = encodeURIComponent(decodeURIComponent(pin)); } catch (e) {}

    var value = 'pin=' + pin + ';wskey=' + wskey + ';';
    var prevVal = $prefs.valueForKey(KEY) || '';
    var prevTime = $prefs.valueForKey(TIME_KEY) || '';
    var nowMs = Date.now();
    var prevMs = prevTime ? Date.parse(prevTime) : 0;

    $prefs.setValueForKey(value, KEY);
    $prefs.setValueForKey(new Date(nowMs).toISOString(), TIME_KEY);

    // 15 秒内相同值不重复弹窗，避免 api.m.jd.com 高频刷屏
    if (value !== prevVal || !prevMs || (nowMs - prevMs > 15000)) {
      notify('已写入 BoxJS', 'pin=' + pin + '\n' + value.length + ' 字符，等待推送脚本同步到青龙');
    }
  } catch (e) {
    notify('抓取失败', String((e && e.message) || e));
  }

  done();
})();
