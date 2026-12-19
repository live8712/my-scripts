/**
 * 京东 wskey 抓取脚本（Quantumult X · rewrite 脚本）
 * 作用：从京东 APP 的 im-x.jd.com 请求头 Cookie 中提取 pin + wskey，
 *      写入 BoxJS / QX 的 $prefs（键 JD_WSCK），供推送脚本同步到青龙。
 *
 * 本脚本不含任何密钥，可安全放在公开仓库。
 *
 * 配置方式（推荐用订阅，不用手动加这一行）：
 *   在 QX 里导入 quanx.conf 订阅即可，下面这行只是说明用途：
 *   ^https?:\/\/im-x\.jd\.com\/ url script-request-header <本脚本URL>, tag=京东wskey
 *
 * 使用：QX 开启 MITM + 信任证书 → 打开京东 APP 刷新首页 → 看通知"已写入 BoxJS"
 */

(function () {
  'use strict';

  var KEY = 'JD_WSCK';
  var TIME_KEY = 'JD_WSCK_TIME';
  var DEBUG_KEY = 'JD_WSCK_DEBUG_ONCE';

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

    // 临时诊断：首次触发时报告一次，定位后移除。只报一次，避免刷屏。
    try {
      if (!$prefs.valueForKey(DEBUG_KEY)) {
        var host = (url.match(/:\/\/([^/]+)/) || [,''])[1];
        var hasWskey = /(?:^|;\s*)wskey=/i.test(cookie);
        var hasPin = /(?:^|;\s*)(?:pt_)?pin=/i.test(cookie);
        notify('诊断', '脚本已触发',
          'host=' + host + '\nCookie长度=' + cookie.length + '\n含wskey=' + hasWskey + ' 含pin=' + hasPin);
        $prefs.setValueForKey('1', DEBUG_KEY);
      }
    } catch (e) {}

    if (!cookie) { done(); return; }

    var mWskey = cookie.match(/(?:^|;\s*)wskey=([^;]+)/i);
    // 京东请求头里 pin 可能是 pin= 也可能是 pt_pin=，两种都要认
    var mPin = cookie.match(/(?:^|;\s*)(?:pt_)?pin=([^;]+)/i);
    if (!mWskey || !mPin) { done(); return; }

    var wskey = mWskey[1].trim();
    var pin = mPin[1].trim();
    // pin 若是中文需转成 URL 编码；先解码再编码，保证幂等
    try { pin = encodeURIComponent(decodeURIComponent(pin)); } catch (e) {}

    var value = 'pin=' + pin + ';wskey=' + wskey + ';';
    $prefs.setValueForKey(value, KEY);
    $prefs.setValueForKey(new Date().toISOString(), TIME_KEY);

    notify('已写入 BoxJS', 'pin=' + pin + '\n' + value.length + ' 字符，等待推送脚本同步到青龙');
  } catch (e) {
    notify('抓取失败', String((e && e.message) || e));
  }

  done();
})();
