# Oliver Arcade

Emulador offline para Android 8 ou posterior e Mac Apple Silicon com macOS 13 ou posterior. Controles multitoque e teclado. Roda localmente em uma WebView com o [JSNES 3.1.0](https://github.com/bfirsh/jsnes) (Apache 2.0). O APK dispensa conexão de internet.

O Super Nintendo usa [Snes9x](https://github.com/snes9xgit/snes9x) via [snes9x-wasm 0.3.1](https://github.com/wasm-gaming/snes9x-wasm), incorporado ao HTML e inicializado apenas ao abrir um jogo de SNES. É necessário que a WebView suporte WebAssembly. Distribuição para uso pessoal e não comercial, conforme a [licença do Snes9x](LICENSE-Snes9x.txt).

Os portáteis usam [mGBA em WebAssembly](https://github.com/wasm-gaming/mGBA-wasm) com [licença MPL 2.0](LICENSE-mGBA.txt). O Nintendo 64 usa [N64Wasm e os componentes Mupen64Plus incluídos nessa revisão](https://github.com/nbarkhina/N64Wasm/tree/bfac222f8a27287022844b47000328531834e9c1) em modo de compatibilidade. Consulte o [aviso do N64Wasm](LICENSE-N64Wasm.txt) e as licenças de cada componente no código de origem.

| Console | Arquivos | Limite por jogo |
| --- | --- | --- |
| NES | .nes | 4 MB |
| SNES | .sfc e .smc | 8 MB |
| Game Boy e Color | .gb e .gbc | 8 MB |
| Game Boy Advance | .gba | 32 MB |
| Nintendo 64 (experimental) | .z64, .v64 e .n64 | 64 MB |

O N64 requer WebGL 2 e uma reserva de memória de 512 MB para o núcleo. Pode ficar lento em tablets, inclusive no Fire HD 10. O aplicativo não depende do Google Play. A geração do Fire e a versão do WebView influenciam a compatibilidade.

## Biblioteca

Abra **Biblioteca → Escolher pasta** e selecione a pasta dos jogos. O app verifica subpastas, lê ZIPs, ignora arquivos incompatíveis e reúne cópias idênticas. Busque pelo nome, filtre por console e toque na capa para jogar. No Mac e no Android, a pasta fica salva. Use **Atualizar** depois de adicionar jogos. No navegador, selecione a pasta novamente para incluir arquivos novos.

Para usar uma capa local, coloque uma imagem PNG, JPG ou WebP ao lado do jogo com o mesmo nome antes da extensão. A opção **Capas online** vem ligada e consulta o [Libretro no GitHub](https://github.com/libretro-thumbnails) pelo nome do jogo e console quando não há imagem local ou em cache. A ROM fica no aparelho. Desmarque a opção antes de selecionar a pasta se quiser evitar essas consultas. As capas encontradas ficam disponíveis offline. Quando não há correspondência, aparece o título.

## Mac

Baixe [Oliver-Mac-arm64.zip](https://github.com/halan/oliver-emulator/releases/latest/download/Oliver-Mac-arm64.zip) e extraia Oliver Arcade.app. A assinatura é local, sem notarização da Apple. Use ⌘O ou o botão ROM para abrir um jogo. No teclado do N64, as setas controlam a direção, C aciona Z e I/K/J/L acionam os quatro botões C. Q/W são os ombros L/R.

No Mac, **Jogos → Catálogo Emurom** (⌘D) abre uma janela separada. A integração é experimental e depende do site oferecer um download compatível. Confirme apenas arquivos que você tem autorização para baixar. Para incluir os arquivos salvos na biblioteca, escolha a pasta Oliver Arcade em Downloads.

## Android

1. Baixe [Oliver-NES.apk](https://github.com/halan/oliver-emulator/releases/latest/download/Oliver-NES.apk) no tablet e instale.
2. Toque em **Abrir ROM ou ZIP**. Escolha um dos formatos da tabela ou um ZIP sem senha de até 72 MB. Se houver vários jogos, selecione um na lista. A extração ocorre no aparelho com [fflate](https://github.com/101arrowz/fflate) (MIT). O APK público não contém jogos.
3. Toque em **Jogar** e use **Start** na tela do jogo. Para trocar de jogo, toque em **ROM**.

O app tenta guardar a última ROM no armazenamento local da WebView. O progresso da partida se perde ao encerrar o app. A compatibilidade depende do mapper e da versão da WebView.

## Desenvolvimento

Com Node.js 22 ou mais recente, execute `npm ci` e `npm run build`. Na primeira compilação, prepare64.js baixa os componentes do N64Wasm, confere os identificadores Git e usa o cache em dist nas próximas execuções. Abra Oliver.html no navegador. As setas movem o personagem, X e Z acionam A e B, Enter aciona Start, Shift aciona Select e espaço pausa. No SNES, S e A acionam X e Y. Q e W acionam L e R. O app limita a execução a um quadro por atualização da tela e descarta atrasos acumulados. O NES tem alvo de 60 quadros por segundo. O SNES usa a frequência PAL ou NTSC informada pelo núcleo.

Para gerar o app no Mac, instale as ferramentas do Xcode, Node e Python com Pillow, execute `npm run mac` e depois `npm run dev`.

Para Android, configure JAVA_HOME (JDK 17) e ANDROID_HOME (SDK 35 e Build Tools 35.0.0). Execute `bash android/build.sh`. O resultado fica em dist/Oliver-NES.apk. Guarde uma cópia privada de .android-signing para assinar atualizações.

Para uso local com Super Mario Bros. 3 (USA Rev 1), passe o caminho do arquivo .nes ou .zip com uma única ROM como argumento a `npm run build --` ou a `bash android/build.sh`. Essa variante inclui a ROM. Ambas as versões reconhecem essa revisão e avançam a abertura silenciosa ao tocar em Jogar. Mantenha esses arquivos privados. As duas variantes usam o mesmo identificador de aplicativo.

## Testes

Instale o Chromium com `npx playwright-core install chromium`. Gere a variante pessoal do HTML e rode `npm run check` para testar o jogo, multitoque e pausa. Com ambos os APKs gerados, o teste também confere a seleção e reabertura da ROM no HTML extraído do APK público.

O teste de ritmo simula 60, 90 e 120 Hz e uma interrupção. O cartucho sintético de SNES em `test-cartridge.js` muda a cor de fundo de acordo com o controle. Para testar no AVD 1280 × 800, gere o APK público, execute `node test-cartridge.js` e rode `npm run check -- --android dist/test.zip` com Python 3 e Pillow disponíveis.

Use `npm run check -- --extra` para gerar os cartuchos sintéticos de GBC, GBA e N64 e verificar a cor renderizada no Chromium. Para o WebKit do Mac, compile `swiftc macos/check.swift -o dist/check-mac` e rode `npm run check -- --mac` depois de gerar o app e os cartuchos de teste. Para Android, use `npm run check -- --android dist/test-z64.zip` ou troque z64 por gba ou gbc. Os testes não medem a velocidade de jogos comerciais.

Depois de gerar o app Mac e rodar o teste extra, use `node build.js '' dist/new.html` e `npm run check -- --library caminho/mario3.zip` com um ZIP local de Super Mario Bros. 3 para criar a pasta de teste em dist. Use `npm run check -- --android library` no AVD. No Mac, compile `swiftc macos/LibraryCheck.swift macos/Library.swift -o dist/library-check` e execute `npm run check -- --mac-library`.

## Áudio

Antes de abrir o jogo, toque em **Teste de som**. Compare o bipe em **Android** e **Web Audio**. O último modo selecionado fica salvo. O painel mostra o volume de mídia e, quando disponível, a saída do Android.

O APK envia o som do jogo ao AudioTrack do Android a 48 kHz. As teclas de volume ajustam a mídia durante o jogo. Se a saída nativa falhar ao iniciar, o app tenta Web Audio. Toque em **Ativar som** se o navegador suspender o áudio.

Para testar com um dispositivo virtual Android, configure ANDROID_HOME, ANDROID_AVD_HOME e AVD_NAME. Gere o APK pessoal e execute `npm run check -- --android`. Para testar o APK público com a ROM de teste, use `npm run check -- --android caminho/arquivo.zip`. O teste abre uma instância temporária do AVD na porta 5584 e verifica a saída de áudio no sistema.
