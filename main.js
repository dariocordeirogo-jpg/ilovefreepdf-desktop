// iLoveFreePDF Desktop — janela do site com botão Voltar, associação a arquivos e abertura de PDFs/imagens do sistema.
const { app, BrowserWindow, shell, ipcMain, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

const SITE = 'https://www.ilovefreepdf.com.br';
// Ferramenta sugerida para cada tipo de arquivo aberto pelo sistema.
const TOOL_BY_EXT = {
  '.pdf': 'visualizar-pdf',
  '.jpg': 'jpg-para-pdf', '.jpeg': 'jpg-para-pdf', '.png': 'jpg-para-pdf',
  '.webp': 'jpg-para-pdf', '.bmp': 'jpg-para-pdf', '.gif': 'jpg-para-pdf',
  '.heic': 'jpg-para-pdf', '.tiff': 'jpg-para-pdf', '.tif': 'jpg-para-pdf',
};

let win = null;
let pendingFile = null; // arquivo recebido antes da janela existir (open-file do macOS / argv do Windows)

function toolForFile(p) {
  return TOOL_BY_EXT[path.extname(p).toLowerCase()] || 'visualizar-pdf';
}

// ---------- janela principal ----------
function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 420,
    minHeight: 500,
    backgroundColor: '#f6f8f7',
    icon: path.join(__dirname, 'icon.png'),
    title: 'iLoveFreePDF',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  });

  Menu.setApplicationMenu(null); // sem barra de menu; navegação é pelos botões injetados

  win.webContents.setWindowOpenHandler(({ url }) => {
    // links externos (ex.: termos, pagamentos) abrem no navegador do sistema
    if (url.startsWith(SITE)) return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true } };
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // downloads e links de arquivo vão para a pasta de downloads do usuário
  win.webContents.session.on('will-download', (e, item) => {
    const dir = app.getPath('downloads');
    item.setSavePath(path.join(dir, item.getFilename()));
    item.once('done', () => shell.showItemInFolder(item.getSavePath()));
  });

  win.webContents.on('did-finish-load', () => {
    injectChrome();
    if (pendingFile) { const f = pendingFile; pendingFile = null; sendFileToPage(f); }
    else win.webContents.send('ifp:can-go-back', win.webContents.navigationHistory.canGoBack());
  });

  win.webContents.on('did-navigate', () => {
    if (win && !win.isDestroyed()) win.webContents.send('ifp:can-go-back', win.webContents.navigationHistory.canGoBack());
  });

  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (isMain) setTimeout(() => { try { win.webContents.loadURL(SITE); } catch {} }, 3000);
  });

  win.loadURL(SITE);
  win.on('closed', () => { win = null; });
}

// ---------- UI injetada: botão Voltar + painel "Definir como padrão" ----------
const CHROME_JS = String.raw`
(() => {
  if (window.__ifpDesktop) return; window.__ifpDesktop = true;
  const css = document.createElement('style'); css.textContent = [
    '.ifp-dback,.ifp-dgear{position:fixed;left:14px;z-index:2147483000;width:46px;height:46px;border-radius:50%;',
    'border:none;background:#fff;color:#1c7c54;box-shadow:0 2px 10px rgba(0,0,0,.22);cursor:pointer;',
    'display:flex;align-items:center;justify-content:center;transition:opacity .15s,transform .15s}',
    '.ifp-dback{bottom:14px}.ifp-dgear{bottom:68px}',
    '.ifp-dback:hover,.ifp-dgear:hover{transform:scale(1.06)}',
    '.ifp-dback[disabled]{opacity:.35;pointer-events:none}',
    '.ifp-dback svg,.ifp-dgear svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}',
    '.ifp-dpanel{position:fixed;left:14px;bottom:120px;z-index:2147483001;background:#fff;border-radius:14px;',
    'box-shadow:0 8px 30px rgba(0,0,0,.25);padding:16px;width:290px;font:14px/1.45 system-ui,sans-serif;color:#222}',
    '.ifp-dpanel h4{margin:0 0 8px;font-size:15px}.ifp-dpanel p{margin:0 0 10px;color:#555;font-size:13px}',
    '.ifp-dpanel button{width:100%;padding:9px 12px;border:1px solid #cfd8d3;background:#f2f7f4;border-radius:9px;',
    'cursor:pointer;font-size:13.5px;margin-bottom:6px;text-align:left}',
    '.ifp-dpanel button:hover{background:#e4efe9}',
    '.ifp-dpanel .msg{font-size:12.5px;color:#1c7c54;margin-top:4px}',
    '@media (prefers-color-scheme:dark){.ifp-dback,.ifp-dgear{background:#233229;color:#7fd6a8}',
    '.ifp-dpanel{background:#233229;color:#dfe9e3}.ifp-dpanel p{color:#a9bdb2}',
    '.ifp-dpanel button{background:#2d4236;border-color:#3c5546;color:#dfe9e3}.ifp-dpanel button:hover{background:#374e40}}'
  ].join(''); document.head.appendChild(css);

  const mk = (cls, svg, title) => {
    const b = document.createElement('button'); b.className = cls; b.title = title;
    b.setAttribute('aria-label', title); b.innerHTML = '<svg viewBox="0 0 24 24">' + svg + '</svg>';
    document.body.appendChild(b); return b;
  };
  const back = mk('ifp-dback', '<path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/>', 'Voltar (Alt+←)');
  back.onclick = () => window.__ifpDesktopApi.back();
  window.__ifpDesktopApi.onCanGoBack(ok => { back.disabled = !ok; });

  const gear = mk('ifp-dgear', '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>', 'Opções do app');

  gear.onclick = () => {
    let panel = document.querySelector('.ifp-dpanel');
    if (panel) { panel.remove(); return; }
    panel = document.createElement('div'); panel.className = 'ifp-dpanel';
    panel.innerHTML = '<h4>iLoveFreePDF no computador</h4>'
      + '<p>Torne o app o leitor padrão do sistema para abrir PDF e imagens com duplo clique.</p>'
      + '<button id="ifp-d-default">Definir como leitor padrão de PDF e imagens</button>'
      + '<button id="ifp-d-help">Abrir configurações do sistema</button>'
      + '<div class="msg" id="ifp-d-msg"></div>';
    document.body.appendChild(panel);
    panel.querySelector('#ifp-d-default').onclick = async () => {
      const r = await window.__ifpDesktopApi.setDefaultPdf();
      panel.querySelector('#ifp-d-msg').textContent = (r && r.msg) || '';
    };
    panel.querySelector('#ifp-d-help').onclick = () => window.__ifpDesktopApi.openSettings();
    setTimeout(() => document.addEventListener('click', function h(e) {
      if (!panel.contains(e.target) && e.target !== gear) { panel.remove(); document.removeEventListener('click', h); }
    }), 0);
  };
})();
`;

function injectChrome() {
  win.webContents.executeJavaScript(CHROME_JS).catch(() => {});
}

// ---------- abrir arquivo vindo do sistema ----------
function sendFileToPage(filePath) {
  if (!win) return;
  let buf;
  try { buf = fs.readFileSync(filePath); } catch { return; }
  const tool = toolForFile(filePath);
  win.webContents.loadURL(`${SITE}/${tool}`).then(() => {
    // o preload recebe via IPC e injeta o arquivo no input da ferramenta
    win.webContents.send('ifp:open-file', { name: path.basename(filePath), type: mimeFor(filePath) }, buf.toString('base64'));
    win.webContents.send('ifp:can-go-back', win.webContents.navigationHistory.canGoBack());
  }).catch(() => {});
}
function mimeFor(p) {
  const e = path.extname(p).toLowerCase();
  if (e === '.pdf') return 'application/pdf';
  if (e === '.png') return 'image/png';
  if (e === '.webp') return 'image/webp';
  if (e === '.gif') return 'image/gif';
  if (['.jpg', '.jpeg'].includes(e)) return 'image/jpeg';
  if (['.tiff', '.tif'].includes(e)) return 'image/tiff';
  return 'application/octet-stream';
}

// ---------- padrão do sistema ----------
ipcMain.handle('ifp:set-default-pdf', () => {
  try {
    if (process.platform === 'darwin') {
      app.setAsDefaultProtocolClient('pdf');
      shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles');
      return { ok: true, msg: 'No Finder: clique com o botão direito no PDF > Abrir com > iLoveFreePDF > "Sempre".' };
    }
    // Windows: registra a associação e abre o painel de aplicativos padrão
    app.setAsDefaultProtocolClient('pdf');
    shell.openExternal('ms-settings:defaultapps');
    return { ok: true, msg: 'Escolha iLoveFreePDF como padrão para .PDF na tela que abriu. No instalador (.exe) a associação já vem registrada.' };
  } catch (e) { return { ok: false, msg: e.message }; }
});
ipcMain.handle('ifp:open-settings', () => {
  shell.openExternal(process.platform === 'darwin'
    ? 'x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles'
    : 'ms-settings:defaultapps');
});

// ---------- ciclo de vida ----------
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) { app.quit(); }
else {
  app.on('second-instance', (e, argv) => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
    const f = fileFromArgv(argv);
    if (f) { win ? sendFileToPage(f) : pendingFile = f; }
  });

  app.whenReady().then(() => {
    // registrar protocolo ilovefreepdf:// (links de recebimento futuros)
    try { app.setAsDefaultProtocolClient('ilovefreepdf'); } catch {}
    const f = fileFromArgv(process.argv);
    if (f) pendingFile = f;
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });

  // macOS: duplo clique num PDF associado ao app
  app.on('open-file', (e, p) => {
    e.preventDefault();
    if (app.isReady() && win) sendFileToPage(p); else pendingFile = p;
  });
}

function fileFromArgv(argv) {
  if (process.platform !== 'win32') return null;
  for (let i = argv.length - 1; i >= 1; i--) {
    const a = argv[i];
    if (a && !a.startsWith('-') && /\.(pdf|jpe?g|png|webp|bmp|gif|heic|tiff?)$/i.test(a) && fs.existsSync(a)) return path.resolve(a);
  }
  return null;
}

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
