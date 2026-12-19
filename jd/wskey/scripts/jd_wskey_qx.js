/**
 * 京东 wskey 抓取脚本（Quantumult X · rewrite 脚本）
 * 作用：从京东 APP 请求头 Cookie 中提取 pin + wskey，
 *      写入 BoxJS / QX 的 $prefs（键 JD_WSCK），供推送脚本同步到青龙。
 */

(function () {
  'use strict';

  var KEY = 'JD_WSCK';
  var TIME_KEY = 'JD_WSCK_TIME';
  var LAST_PIN_KEY = 'JD_WSCK_LAST_PIN';
  var DEBUG_API_KEY = 'JD_WSCK_DEBUG_API_V4';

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
    var url = $request.url || '';
    var host = (url.match(/:\/\/([^/]+)/) || ['', ''])[1];

    var mWskey = cookie.match(/(?:^|;\s*)wskey=([^;]+)/i);
    var mPin = cookie.match(/(?:^|;\s*)(?:pt_)?pin=([^;]+)/i);

    // 顺手缓存 pt_pin / pin（部分请求可能只带 wskey 不带 pin）
    if (mPin && mPin[1].trim()) {
      $prefs.setValueForKey(mPin[1].trim(), LAST_PIN_KEY);
    }

    console.log('[jd_wskey] hit ' + host + ' cookieLen=' + cookie.length + ' wskey=' + (!!mWskey) + ' pin=' + (!!mPin));

    // 针对 api.m.jd.com 单独弹一次诊断，避免被 mars.jd.com 占掉
    if (host === 'api.m.jd.com') {
      try {
        if (!$prefs.valueForKey(DEBUG_API_KEY)) {
          notify(
            '诊断-api.m已命中',
            'Cookie长度=' + cookie.length + '\n含wskey=' + (!!mWskey) + ' 含pin=' + (!!mPin)
          );
          $prefs.setValueForKey('1', DEBUG_API_KEY);
        }
      } catch (e) {}
    }

    if (!mWskey) { done(); return; }

    var wskey = mWskey[1].trim();
    var pin = (mPin && mPin[1].trim()) || ($prefs.valueForKey(LAST_PIN_KEY) || '').trim();
    if (!pin) {
      notify('抓到wskey但缺pin', '请先刷新一下京东“我的”页面后再试');
      done();
      return;
    }

    try { pin = encodeURIComponent(decodeURIComponent(pin)); } catch (e) {}

    var value = 'pin=' + pin + ';wskey=' + wskey + ';';
    var prevVal = $prefs.valueForKey(KEY) || '';
    var prevTime = $prefs.valueForKey(TIME_KEY) || '';
    var nowMs = Date.now();
    var prevMs = prevTime ? Date.parse(prevTime) : 0;

    $prefs.setValueForKey(value, KEY);
    $prefs.setValueForKey(new Date(nowMs).toISOString(), TIME_KEY);

    if (value !== prevVal || !prevMs || (nowMs - prevMs > 15000)) {
      notify('已写入 BoxJS', 'pin=' + pin + '\n' + value.length + ' 字符，等待推送脚本同步到青龙');
    }
  } catch (e) {
    notify('抓取失败', String((e && e.message) || e));
  }

  done();
})();
