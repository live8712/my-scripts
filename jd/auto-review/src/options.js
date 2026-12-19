/* 设置页逻辑：读写 chrome.storage.local.config + 测试按钮 + 去京东页面的快捷入口 */
(function () {
  'use strict';

  const FIELDS = [
    'textSource', 'textComposeMode', 'textPoolSize', 'textMaxChars', 'minScore',
    'apiUrl', 'apiKey', 'modelName', 'panelTheme',
    'minReviewChars', 'minReviewRetry', 'fallbackTail',
    'imgPerProduct', 'imgCountMin', 'imgCountMax', 'imgSourceMode',
    'imgUploadMode', 'imgUploadBatch', 'imgUploadGapMinSec', 'imgUploadGapMaxSec',
    'imgUploadWaitMinSec', 'imgUploadWaitMaxSec', 'noImageAction',
    'clickDelayMinSec', 'clickDelayMaxSec', 'stepDelayMinSec', 'stepDelayMaxSec',
    'orderDelayMinSec', 'orderDelayMaxSec', 'maxPerRun', 'maxConcurrent', 'uploadWaitTimeoutSec',
    'qlBase', 'qlClientId', 'qlClientSecret', 'qlEnvName', 'qlRemarks'
  ];
  const CHECKS = ['supportNewCenter', 'enableImage',
    'imgRandomCount', 'avoidReuseImage', 'typeLikeHuman', 'riskStop', 'blockPopups'];

  const $ = (id) => document.getElementById(id);

  /* ---------------- 读写配置 ---------------- */

  function fill(cfg) {
    FIELDS.forEach((k) => { if ($(k)) $(k).value = cfg[k] == null ? '' : cfg[k]; });
    CHECKS.forEach((k) => { if ($(k)) $(k).checked = !!cfg[k]; });
    // 模式是下拉：模拟 / 真实
    if ($('dryRun')) $('dryRun').value = cfg.dryRun ? 'sim' : 'real';
    renderMcWarn();
  }

  function collect() {
    const out = {};
    FIELDS.forEach((k) => {
      const el = $(k);
      if (!el) return;
      const v = el.value.trim();
      out[k] = (el.type === 'number') ? (v === '' ? JDAR_DEFAULTS[k] : Number(v)) : v;
    });
    CHECKS.forEach((k) => { if ($(k)) out[k] = $(k).checked; });
    out.dryRun = $('dryRun') ? ($('dryRun').value === 'sim') : !!JDAR_DEFAULTS.dryRun;
    return out;
  }

  function load() {
    chrome.storage.local.get(['config', MODEL_LIST_KEY], (o) => {
      const cfg = Object.assign({}, JDAR_DEFAULTS, o.config || {});
      fill(cfg);
      // 上次探测到的模型列表也带回来，省得每次重新探测
      const saved = o[MODEL_LIST_KEY];
      if (saved && saved.ids && saved.ids.length) renderModelChoices(saved.ids, cfg.modelName);
    });
  }

  function msg(text, color) {
    const el = $('msg');
    el.textContent = text;
    el.style.color = color || '#28a745';
    setTimeout(() => { if (el.textContent === text) el.textContent = ''; }, 5000);
  }

  function showOut(id, text, ok) {
    const el = $(id);
    if (!el) return;
    el.style.display = 'block';
    el.style.color = ok ? '#1f8a3b' : '#d93a3f';
    el.style.borderColor = ok ? 'rgba(31,138,59,.35)' : 'rgba(217,58,63,.35)';
    el.textContent = text;
  }

  /* ---------------- 后台并发：默认关闭，开启必须确认 ---------------- */

  function renderMcWarn() {
    const el = $('mcWarn');
    const n = Number($('maxConcurrent') && $('maxConcurrent').value) || 1;
    if (el) el.style.display = (n > 1) ? 'inline-block' : 'none';
  }

  if ($('maxConcurrent')) {
    $('maxConcurrent').addEventListener('change', () => {
      const el = $('maxConcurrent');
      const n = Math.max(1, Math.min(5, Math.floor(Number(el.value) || 1)));
      if (n > 1) {
        const okGo = window.confirm(
          '要开启「后台并发 = ' + n + '」吗？\n\n' +
          '开启后会有最多 ' + n + ' 个标签页同时跑：\n' +
          '· 多条评价会几乎同时上传、同时提交\n' +
          '· 这是最明显的风控特征，可能触发限流/软封\n' +
          '· 只在确实需要、且你清楚后果时才开\n\n' +
          '确定开启吗？'
        );
        if (!okGo) {
          el.value = '1';
          renderMcWarn();
          msg('已保持关闭（并发 = 1）', '#1f8a3b');
          chrome.storage.local.set({ config: collect() });
          return;
        }
        msg('已开启并发 = ' + n + '（记得点「保存设置」）', '#d93a3f');
      } else {
        msg('并发已关闭（= 1）');
      }
      el.value = String(n);
      renderMcWarn();
    });
  }

  $('save').addEventListener('click', () => {
    const cfg = collect();
    chrome.storage.local.set({ config: cfg }, () => {
      if (cfg.textSource === 'ai' && !cfg.apiKey) {
        msg('已保存，但「只用 AI」却没填密钥，跑到生成文案时会停下', '#e4393c');
      } else {
        msg('已保存 ✓' + (cfg.dryRun ? '（当前默认：模拟）' : '（当前默认：真实提交）'));
      }
    });
  });

  $('reset').addEventListener('click', () => {
    chrome.storage.local.set({ config: Object.assign({}, JDAR_DEFAULTS) }, () => {
      fill(Object.assign({}, JDAR_DEFAULTS));
      msg('已恢复默认（免 AI + 试跑）');
    });
  });

  /* ---------------- 自建网关：申请该来源的 host 权限 ---------------- */

  function originOf(u) {
    let s = String(u || '').trim();
    if (!s) return '';
    if (!/^https?:\/\//i.test(s)) s = 'http://' + s;
    try { return new URL(s).origin; } catch (e) { return ''; }
  }

  $('grantPerm').addEventListener('click', () => {
    const origin = originOf($('apiUrl').value);
    if (!origin) { msg('接口地址填得不对', '#e4393c'); return; }
    chrome.permissions.request({ origins: [origin + '/*'] }, (granted) => {
      msg(granted ? ('已授权 ' + origin) : '没授权，自定义接口会请求失败', granted ? '#28a745' : '#e4393c');
    });
  });

  /* ---------------- 探测模型（GET /v1/models） ---------------- */

  const MODEL_LIST_KEY = 'JDAR_MODEL_LIST';

  /** 把探测到的模型渲染成一排可点的小按钮，点一下直接设为模型名 */
  function renderModelChoices(ids, current) {
    const box = $('modelChoices');
    if (!box) return;
    box.innerHTML = '';
    if (!ids || !ids.length) { box.style.display = 'none'; return; }
    box.style.display = 'block';

    const tip = document.createElement('div');
    tip.className = 'tip';
    tip.textContent = '探测到 ' + ids.length + ' 个模型 —— 点一下直接选用（当前：' + (current || '空') + '）';
    box.appendChild(tip);

    ids.forEach((id) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = id;
      if (id === current) b.className = 'cur';
      b.addEventListener('click', () => {
        $('modelName').value = id;
        chrome.storage.local.set({ config: collect() });
        renderModelChoices(ids, id);
        msg('模型名已设为 ' + id + '（已自动保存）', '#28a745');
      });
      box.appendChild(b);
    });
  }

  $('probeModels').addEventListener('click', () => {
    const cfg = collect();
    chrome.storage.local.set({ config: cfg });

    const origin = originOf(cfg.apiUrl);
    if (!origin) { showOut('testOutModel', '❌ 接口地址填得不对：' + (cfg.apiUrl || '(空)'), false); return; }

    showOut('testOutModel', '准备中…（确认对 ' + origin + ' 的访问权限）', true);
    chrome.permissions.request({ origins: [origin + '/*'] }, (granted) => {
      if (!granted) {
        showOut('testOutModel', '❌ 没拿到 ' + origin + ' 的访问权限，请求会被浏览器拦掉。\n' +
          '请点「授权当前接口地址」，或重新点一次「探测模型」并在弹窗里点「允许」。', false);
        return;
      }
      showOut('testOutModel', '探测中…（GET 模型列表）\n已授权：' + origin, true);
      chrome.runtime.sendMessage({ type: 'listModels' }, (r) => {
        if (chrome.runtime.lastError) { showOut('testOutModel', '❌ 扩展通道错误：' + chrome.runtime.lastError.message, false); return; }
        if (!r) { showOut('testOutModel', '❌ 后台没有返回', false); return; }
        if (!r.ok) {
          showOut('testOutModel', [
            '❌ 探测失败',
            '耗时：' + r.ms + ' ms',
            '错误：' + r.error,
            '',
            '常见原因：',
            '  ① 该网关没实现 GET /v1/models（不少自建网关只做了 /chat/completions）→ 那就手填模型名，再用「测试大模型」验证',
            '  ② 密钥不对（401）或没授权该地址',
            '  ③ 地址写错（会自动按 /v1/models 拼，完整地址也会显示在下面的成功结果里）'
          ].join('\n'), false);
          return;
        }

        const ids = r.ids || [];
        let cur = ($('modelName').value || '').trim();

        // 只有一个模型、而且输入框还是空的 → 直接替你选上，省一步
        if (ids.length === 1 && !cur) {
          cur = ids[0];
          $('modelName').value = cur;
          chrome.storage.local.set({ config: collect() });
        }

        chrome.storage.local.set({ [MODEL_LIST_KEY]: { ids: ids, at: Date.now() } });
        renderModelChoices(ids, cur);

        const lines = [
          ids.length ? ('✅ 探测到 ' + ids.length + ' 个模型 —— 点下面那排按钮直接选') : '⚠️ 接口通了，但没返回任何模型',
          '耗时：' + r.ms + ' ms',
          '地址：' + r.url,
          ''
        ];
        if (!ids.length) {
          lines.push('接口存在但列表为空，请手动填模型名（然后用「测试大模型」验证）。');
        } else {
          const ci = ids.filter((x) => x.toLowerCase() === cur.toLowerCase())[0];
          if (!cur) lines.push('👉 模型名还是空的：点下面那排按钮选一个。');
          else if (ids.indexOf(cur) !== -1) lines.push('👉 当前填的「' + cur + '」在列表里 ✅');
          else if (ci) lines.push('⚠️ 当前填的「' + cur + '」不在列表里，大小写对不上 —— 应该是「' + ci + '」');
          else lines.push('⚠️ 当前填的「' + cur + '」不在列表里 —— 很可能是拼错了，点下面那排按钮选。');
        }
        showOut('testOutModel', lines.join('\n'), true);
      });
    });
  });

  /* ---------------- 测试大模型 ---------------- */

  function renderLlmResult(r) {
    if (r.ok) {
      showOut('testOutLlm', [
        '✅ 大模型可用',
        '耗时：' + r.ms + ' ms',
        '模型：' + r.info.model,
        '实际调用地址：' + r.info.url + (r.info.urlRewritten ? '（已自动补全）' : ''),
        '返回字数（去空白）：' + r.chars + ' 字　门槛 ≥' + r.info.minChars + ' 字：' +
          (r.passMinChars ? '通过 ✅' : '不足 ⚠️（实跑时会自动重试 2 次，再不足才补兜底结尾）'),
        '',
        '--- 模型返回的正文 ---',
        r.text || '(空)'
      ].join('\n'), true);
      return;
    }
    showOut('testOutLlm', [
      '❌ 大模型测试失败',
      '耗时：' + r.ms + ' ms',
      '模型：' + r.info.model + '　密钥：' + (r.info.hasKey ? '已填' : '【没填！】'),
      '实际调用地址：' + (r.info.url || r.info.apiUrl) + (r.info.urlRewritten ? '（已自动补全）' : ''),
      '错误：' + r.error,
      '',
      '常见原因：',
      '  ① 密钥里有中文/全角字符或空格 —— Headers 只允许 ISO-8859-1，会直接报 "String contains non ISO-8859-1 code point"',
      '  ② 密钥没填或填错（401/403）',
      '  ③ 自建网关没授权 —— 点上面的「授权当前接口地址」，或重开本页再点一次「测试大模型」',
      '  ④ 接口地址 404 或路径不对（只填到 /v1 也行，会自动补 /v1/chat/completions）',
      '  ⑤ 模型名该网关不认识（404 / model not found）',
      '  ⑥ 网关没开或网络不通（Failed to fetch / 超时）'
    ].join('\n'), false);
  }

  function runLlmTest() {
    chrome.runtime.sendMessage({ type: 'testLlm', productName: '真空保温杯 316不锈钢 500ml' }, (r) => {
      if (chrome.runtime.lastError) { showOut('testOutLlm', '❌ 扩展通道错误：' + chrome.runtime.lastError.message, false); return; }
      if (!r) { showOut('testOutLlm', '❌ 后台没有返回', false); return; }
      renderLlmResult(r);
    });
  }

  $('testLlm').addEventListener('click', () => {
    const cfg = collect();
    chrome.storage.local.set({ config: cfg });

    const origin = originOf(cfg.apiUrl);
    if (!origin) { showOut('testOutLlm', '❌ 接口地址填得不对：' + (cfg.apiUrl || '(空)'), false); return; }

    // 关键：permissions.request 必须在用户手势里同步发起（已授权时不会弹窗）
    showOut('testOutLlm', '准备中…（正在确认对 ' + origin + ' 的访问权限）', true);
    chrome.permissions.request({ origins: [origin + '/*'] }, (granted) => {
      if (!granted) {
        showOut('testOutLlm', '❌ 没拿到 ' + origin + ' 的访问权限，请求会被浏览器拦掉。\n' +
          '请点「授权当前接口地址」，或重新点一次「测试大模型」并在弹窗里点「允许」。', false);
        return;
      }
      showOut('testOutLlm', '测试中…（正在请求大模型，最长 60 秒）\n已授权：' + origin, true);
      runLlmTest();
    });
  });

  /* ---------------- 测试取现成评价 ---------------- */

  $('testPool').addEventListener('click', () => {
    const sku = $('testSku').value.trim();
    if (!/^\d{6,20}$/.test(sku)) {
      showOut('testOutPool', '❌ 先填一个正确的商品 SKU（纯数字，例如 10233255087903）', false);
      return;
    }
    showOut('testOutPool', '测试中…（正在拉取该商品的图文评价）', true);
    chrome.runtime.sendMessage({ type: 'testPool', productId: sku }, (r) => {
      if (chrome.runtime.lastError) { showOut('testOutPool', '❌ 扩展通道错误：' + chrome.runtime.lastError.message, false); return; }
      if (!r) { showOut('testOutPool', '❌ 后台没有返回', false); return; }
      if (!r.ok) {
        showOut('testOutPool', [
          '❌ 取评价失败',
          '耗时：' + r.ms + ' ms',
          '错误：' + r.error,
          '',
          '如果错误里出现 444 / 系统繁忙 / Forbidden，说明这个接口不接受后台发起的请求，',
          '需要改成「借一个 club.jd.com 标签页来取数」——把这个结果发我，我来加。'
        ].join('\n'), false);
        return;
      }
      const lines = [
        '✅ 取到评价池',
        '耗时：' + r.ms + ' ms',
        '评价条数：' + r.total + '　其中带图：' + r.withImages + '　≥' + r.minChars + ' 字：' + r.longEnough,
        '接口报错：' + ((r.errors && r.errors.length) ? r.errors.join(' | ') : '无'),
        '',
        '--- 前 3 条样例（只是给你看池子里有什么）---'
      ];
      (r.sample || []).forEach((s, i) => {
        lines.push((i + 1) + '. ' + s.字数 + ' 字 / ' + s.图 + ' 张图：' + s.开头 + '…');
      });
      if (r.preview) {
        const srcTxt = r.preview.source === 'merged'
          ? ('随机 ' + r.preview.materials + ' 条好评组稿（新拼的）')
          : (r.preview.source === 'single' ? '单条现成评价整条' : '内置模板兜底');
        lines.push('', '--- 实际会填进页面的文案（组稿预览）---',
          '来源：' + srcTxt + '　字数：' + r.preview.chars,
          r.preview.text);
      }
      if (r.longEnough === 0) {
        lines.push('', '⚠️ 没有一条够 ' + r.minChars + ' 字：会走「多条组稿」，再不够才用模板兜底。');
      }
      showOut('testOutPool', lines.join('\n'), true);
    });
  });

  /* ---------------- 去京东评价页：一律 chrome.tabs.create，别把设置页本身导航走 ---------------- */

  function openJd(url) {
    try {
      chrome.tabs.create({ url: url, active: true }, function () { void chrome.runtime.lastError; });
    } catch (e) {
      msg('打开失败：' + (e && e.message || e), '#e4393c');
    }
  }

  $('openJdNew').addEventListener('click', () => openJd('https://comment.m.jd.com/pc-static/center'));
  $('openJdOld').addEventListener('click', () => openJd('https://club.jd.com/myJdcomments/myJdcomment.action?sort=0'));
  $('openJdOrders').addEventListener('click', () => openJd('https://order.jd.com/center/list.action'));

  Array.prototype.forEach.call(document.querySelectorAll('a[data-jd]'), (a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      openJd(a.getAttribute('href'));
    });
  });

  /* ============ CK 管理：抓当前浏览器 Cookie → 手动提交青龙 ============ */

  let captured = null;   // 只放内存，不写 storage、不进日志

  function qlLog(text, ok) { showOut('qlOut', text, ok); }
  function mask(v) {
    v = String(v || '');
    if (!v) return '(空)';
    return v.length <= 14 ? (v.slice(0, 4) + '…') : (v.slice(0, 10) + '…' + v.slice(-6));
  }
  function qlOrigin() {
    let s = String($('qlBase').value || '').trim();
    if (!s) return '';
    if (!/^https?:\/\//i.test(s)) s = 'http://' + s;
    s = s.replace(/\/+$/, '');
    try { return new URL(s).origin; } catch (e) { return ''; }
  }

  $('qlGrant').addEventListener('click', () => {
    const origin = qlOrigin();
    if (!origin) { qlLog('青龙地址不对。要写完整地址，例如 http://192.168.68.88:5700', false); return; }
    chrome.permissions.request({ origins: [origin + '/*'] }, (granted) => {
      qlLog(granted ? ('已授权 ' + origin) : '没授权，提交会被浏览器拦住', granted);
    });
  });

  $('qlCapture').addEventListener('click', () => {
    if (!chrome.cookies || !chrome.cookies.getAll) {
      qlLog('这个浏览器不支持读取 Cookie。', false); return;
    }
    // getAll({url}) 会带上该 URL 适用的所有 Cookie（含 HttpOnly），比按 domain 更保险
    // v0.3.1：多抓几个京东域，避免某些票据只挂在特定域下（thor 在 .jd.com 下，pin 可能在 order/passport）
    const urls = [
      'https://www.jd.com/',
      'https://comment.m.jd.com/',
      'https://order.jd.com/',
      'https://passport.jd.com/',
      'https://club.jd.com/'
    ];
    let left = urls.length;
    const all = [];
    urls.forEach((u) => {
      chrome.cookies.getAll({ url: u }, (cs) => {
        (cs || []).forEach((c) => all.push(c));
        if (--left === 0) finish(all);
      });
    });

    function finish(cookies) {
      const seen = {};
      const byName = {};
      cookies.forEach((c) => {
        const k = c.name + '|' + c.domain + '|' + c.path;
        if (seen[k]) return;
        seen[k] = 1;
        // 同名取域更具体的那个（www.jd.com 优先于 .jd.com）
        if (!byName[c.name] || c.domain.length > byName[c.name].domain.length) byName[c.name] = c;
      });
      // v0.3.1：京东有两套登录票据，同一个浏览器登录也可能只拿到其中一套
      //   A) 移动端/旧版 pt_key + pt_pin → 可写 JD_COOKIE（青龙签到脚本用）
      //   B) PC 端新版 thor + pin/unick → 只能写 PC_COOKIE（评价脚本用）
      // 以前只认 A，导致 PC 端登录明明有效却报「没抓到」。
      const pt = byName.pt_key, ptPin = byName.pt_pin;
      const thor = byName.thor, pin = byName.pin, unick = byName.unick;
      const hasPt = !!(pt && ptPin);
      const hasThor = !!(thor && (pin || unick));
      if (!hasPt && !hasThor) {
        qlLog('没抓到可用的京东登录票据（既没有 pt_key+pt_pin，也没有 thor+pin）。\n' +
          '请先在同一个浏览器里登录京东，再点抓取。\n' +
          '这次抓到的 Cookie 名：' + Object.keys(byName).sort().join(', '), false);
        return;
      }

      const jd = hasPt ? ('pt_key=' + pt.value + ';pt_pin=' + ptPin.value + ';') : '';
      const pc = Object.keys(byName).sort().map((n) => n + '=' + byName[n].value).join('; ') + ';';
      const who = ptPin || pin || unick;
      captured = {
        jd: jd, pc: pc, count: Object.keys(byName).length,
        pt: pt ? pt.value : '', pin: who ? who.value : '',
        hasPt: hasPt, hasThor: hasThor
      };

      // 自动选目标变量：只有 thor 时锁死 PC_COOKIE，禁用 JD_COOKIE 选项避免写入空值
      const sel = $('qlEnvName');
      const jdOpt = sel.querySelector('option[value="JD_COOKIE"]');
      if (jdOpt) jdOpt.disabled = !hasPt;
      sel.value = hasPt ? 'JD_COOKIE' : 'PC_COOKIE';
      const target = sel.value;
      const len = (target === 'JD_COOKIE' ? jd : pc).length;

      const lines = [
        '✅ 抓到 ' + captured.count + ' 个京东 Cookie（当前浏览器登录态）',
        '登录票据：' + (hasPt ? 'pt_key+pt_pin' : '') + (hasPt && hasThor ? ' ＋ ' : '') + (hasThor ? 'thor+pin' : '')
      ];
      if (hasPt) lines.push('pt_key  : ' + mask(pt.value));
      if (hasThor) lines.push('thor    : ' + mask(thor.value));
      lines.push('当前用户: ' + captured.pin);
      lines.push('自动选中: ' + target + '（' + len + ' 字符）');
      if (!hasPt) {
        lines.push('', '⚠️ 当前是 PC 端 thor 登录态，没有 pt_key/pt_pin，无法生成 JD_COOKIE。');
        lines.push('已自动改选 PC_COOKIE。青龙签到脚本若要续期，需在手机端登录抓 pt_key，或换个登录了移动端的浏览器再抓。');
      }
      lines.push('', '完整值只存在本页内存，不会显示在屏幕上。点「② 提交到青龙」才会发送。');
      qlLog(lines.join('\n'), true);
    }
  });

  $('qlEnvName').addEventListener('change', () => {
    if (!captured) return;
    const target = $('qlEnvName').value;
    if (target === 'JD_COOKIE' && !captured.jd) {
      $('qlEnvName').value = 'PC_COOKIE';
      qlLog('这次抓到的是 thor 登录态，没有 pt_key/pt_pin，JD_COOKIE 不可用，已切回 PC_COOKIE。', false);
      return;
    }
    qlLog('目标已切换为 ' + target + '（' + (target === 'JD_COOKIE' ? captured.jd : captured.pc).length + ' 字符），点「② 提交到青龙」生效。', true);
  });

  $('qlClear').addEventListener('click', () => {
    captured = null;
    const jdOpt2 = $('qlEnvName').querySelector('option[value="JD_COOKIE"]');
    if (jdOpt2) jdOpt2.disabled = false;
    chrome.storage.local.get(['config'], (o) => {
      const cfg = Object.assign({}, JDAR_DEFAULTS, o.config || {});
      cfg.qlClientSecret = '';
      chrome.storage.local.set({ config: cfg }, () => {
        $('qlClientSecret').value = '';
        qlLog('已清空本机保存的 Client Secret 和刚抓到的 CK。青龙地址/ID 保留。', true);
      });
    });
  });

  async function qlFetchJson(url, options) {
    const r = await fetch(url, options);
    let data = null;
    try { data = await r.json(); } catch (e) { throw new Error('返回不是 JSON（HTTP ' + r.status + '）'); }
    if (!r.ok || (data && data.code && data.code !== 200)) {
      let msg = (data && (data.message || data.error)) || ('HTTP ' + r.status);
      // 青龙新版校验失败会把字段细节放在 validation 里，拼出来方便定位
      if (data && data.validation && data.validation.body && data.validation.body.message) {
        msg += ' (' + data.validation.body.message + ')';
      }
      throw new Error(msg);
    }
    return data;
  }

  $('qlSubmit').addEventListener('click', async () => {
    if (!captured) { qlLog('请先点「① 抓取当前京东 CK」。', false); return; }
    const origin = qlOrigin();
    const cid = $('qlClientId').value.trim();
    const sec = $('qlClientSecret').value.trim();
    const name = $('qlEnvName').value;
    const remarks = $('qlRemarks').value.trim() || ('本机浏览器抓取 ' + new Date().toLocaleString('zh-CN'));
    if (!origin || !cid || !sec) { qlLog('青龙地址、Client ID、Client Secret 都要填。', false); return; }

    try {
      const has = await chrome.permissions.contains({ origins: [origin + '/*'] });
      if (!has) {
        const ok = await chrome.permissions.request({ origins: [origin + '/*'] });
        if (!ok) throw new Error('没有授权 ' + origin + '，浏览器不允许发请求');
      }
      qlLog('正在连接青龙…');

      const t = await qlFetchJson(origin + '/open/auth/token?client_id=' + encodeURIComponent(cid) +
        '&client_secret=' + encodeURIComponent(sec));
      const token = t.data && t.data.token;
      if (!token) throw new Error('没拿到 token');
      const auth = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };

      const cur = await qlFetchJson(origin + '/open/envs?searchValue=' + encodeURIComponent(name) + '&size=200', { headers: auth });
      const list = (cur.data && cur.data.data) || cur.data || [];
      const exact = (Array.isArray(list) ? list : []).find((e) => e && e.name === name);
      const value = name === 'JD_COOKIE' ? captured.jd : captured.pc;
      if (!value) {
        throw new Error(name === 'JD_COOKIE'
          ? '这次抓到的是 thor 登录态，没有 pt_key/pt_pin，无法写入 JD_COOKIE。请改选 PC_COOKIE。'
          : '没有可用的 Cookie 值，请重新抓取。');
      }
      // v0.3.2：青龙新版 /open/envs 的 PUT 要求单个对象，POST 要求数组。
      // 旧版统一用数组，PUT 会被 Joi 校验拒绝："value" must be of type object。
      const payload = exact
        ? { id: exact.id, name: name, value: value, remarks: remarks }
        : [{ name: name, value: value, remarks: remarks }];

      const saved = await qlFetchJson(origin + '/open/envs', {
        method: exact ? 'PUT' : 'POST', headers: auth, body: JSON.stringify(payload)
      });
      // 青龙 CK 检测会把失效账号自动禁用；写入新 CK 后必须显式启用，否则脚本还是不跑
      let enabled = '原有变量，无需启用';
      if (exact) {
        const en = await qlFetchJson(origin + '/open/envs/enable', {
          method: 'PUT', headers: auth, body: JSON.stringify([exact.id])
        });
        enabled = '已重新启用（id=' + exact.id + '）';
      }
      chrome.storage.local.set({ config: collect() });

      qlLog([
        '✅ 已提交到青龙：' + name + '（' + value.length + ' 字符）',
        '方式：' + (exact ? '更新已有变量' : '新建变量') + '；' + enabled,
        '青龙返回：code=' + saved.code,
        '',
        '提示：青龙的「京东CK检测」会在失效时自动禁用账号；现在已启用，下一轮任务就能用新 CK。',
        '别把本页截图发给别人——里面有青龙地址和备注。'
      ].join('\n'), true);
    } catch (e) {
      qlLog('提交失败：' + ((e && e.message) || e) + '\n\n常见原因：地址/端口写错、Client ID/Secret 不对、没点「授权青龙地址」、青龙没开 OpenAPI。', false);
    }
  });

  // 标题上的版本号直接读 manifest —— 免得改了版本忘了改这里（以前就写死过一次）
  try {
    const badge = $('extVerBadge');
    if (badge) badge.textContent = '正式版 v' + chrome.runtime.getManifest().version;
  } catch (e) { /* ignore */ }

  load();
})();
