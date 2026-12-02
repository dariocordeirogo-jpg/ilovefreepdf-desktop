// Ponte segura entre o site e o Electron: sem acesso a Node nas páginas.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('__ifpDesktopApi', {
  back: () => history.back(),
  onCanGoBack: (cb) => ipcRenderer.on('ifp:can-go-back', (_e, ok) => cb(ok)),
  setDefaultPdf: () => ipcRenderer.invoke('ifp:set-default-pdf'),
  openSettings: () => ipcRenderer.invoke('ifp:open-settings'),
});

// Arquivo aberto pelo sistema (duplo clique no PDF/imagem): o main envia via IPC
// e o preload injeta no input da ferramenta carregada, como se fosse escolha do usuário.
ipcRenderer.on('ifp:open-file', (_e, meta, base64) => {
  try {
    const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    const file = new File([bytes], meta.name, { type: meta.type });
    const input = [...document.querySelectorAll('input[type=file]')].find(i => i.offsetParent !== null)
      || document.querySelector('input[type=file]');
    if (!input) return;
    const dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  } catch {}
});
