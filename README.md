# iLoveFreePDF Desktop

Programa do iLoveFreePDF para **Windows** e **macOS** (Electron): abre o site em uma janela
nativa, com botão **Voltar** dentro das ferramentas, opção de **definir como leitor padrão**
de PDF e imagens e abertura de arquivos direto do sistema (duplo clique).

## Funcionalidades

- Janela nativa com o site completo (sempre atualizado, nada de versão defasada).
- **Botão Voltar** flutuante (canto inferior esquerdo) + `Alt+←` — disponível dentro das ferramentas.
- **Definir como padrão**: engrenagem (canto inferior esquerdo) → "Definir como leitor padrão
  de PDF e imagens". No Windows abre os *Aplicativos padrão*; no macOS orienta o "Abrir com".
- **Abrir PDF/imagem do sistema**: duplo clique num arquivo associado abre o app na ferramenta
  certa (visualizar PDF, JPG→PDF…) já com o arquivo carregado.
- Instalador associa `.pdf .jpg .jpeg .png .webp .bmp .heic` no Windows (MSI) e
  `CFBundleDocumentTypes` no macOS (dmg).
- Links externos abrem no navegador do sistema; downloads vão para *Downloads*.
- Um único instância (segunda chamada foca a janela existente).

## Desenvolvimento

```bash
npm install
# se o postinstall do electron for bloqueado pelo npm:
npm install-scripts approve electron && node node_modules/electron/install.js
# se dist/ vier incompleto, extraia manualmente o zip do cache do electron
npm start
```

## Build

```bash
npx electron-builder --win msi:x64     # Windows: dist/iLoveFreePDF 1.0.0.msi
npx electron-builder --mac             # macOS: dist/iLoveFreePDF-1.0.0.dmg (só em um Mac)
```

- O MSI registra as associações de arquivo na instalação.
- Assinatura de código (opcional): defina `CSC_LINK` e `CSC_KEY_PASSWORD` no ambiente.
- Artefatos publicados no site: `download/iLoveFreePDF-Setup.msi` e
  `download/iLoveFreePDF-Portable-win-x64.zip` (pasta `download/` do repositório do site).

## Notas

- O macOS precisa de um Mac para o build do `.dmg` (ferramentas Xcode).
- Sem assinatura, o Windows pode mostrar SmartScreen na 1ª execução; "Mais informações → Executar mesmo assim".
