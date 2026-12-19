/**
 * 京东 wskey 抓取脚本（Quantumult X · rewrite 脚本）
 * 作用：从京东 APP 的 api.m.jd.com / im-x.jd.com 请求头 Cookie 中提取 pin + wskey，
 *      写入 BoxJS / QX 的 $prefs（键 JD_WSCK），供推送脚本同步到青龙。
 *
 * 本脚本不含任何密钥，可安全放在公开仓库。
 */

(function () {
  'use strict';

  var KEY = 'JD_WSCK';
  var TIME_KEY = 'JD_WSCK_TIME';
  var DEBUG_KEY = 'JD_WSCK_DEBUG_ONCE_V2';

  function notify(subtitle, content) {
    try {
      $notify('京东 wskey', subtitle, content);
    } catch (e) {
      console.log('[jd_wskey] ' + subtitle + ': ' + content);
    }
  }

  function done() {
    // script-request-header 只读取不修改：$done() 不传参，避免清空请求头
    try { $done(); } catch (e) {}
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

    var mWskey = cookie.match(/(?:^|;\s*)wskey=([^;]+)/i);
    var mPin = cookie.match(/(?:^|;\s*)(?:pt_)?pin=([^;]+)/i);

    // 临时诊断：首次触发时报告一次，方便确认是否命中及 Cookie 内容
    try {
      if (!$prefs.valueForKey(DEBUG_KEY)) {
        var host = (url.match(/:\/\/([^/]+)/) || ['', ''])[1];
        notify(
          '诊断-脚本已触发',
          'host=' + host + '\nCookie长度=' + cookie.length + '\n含wskey=' + (!!mWskey) + ' 含pin=' + (!!mPin)
        );
        $prefs.setValueForKey('1', DEBUG_KEY);
      }
    } catch (e) {}

    if (!cookie || !mWskey || !mPin) { done(); return; }

    var wskey = mWskey[1].trim();
    var pin = mPin[1].trim();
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
