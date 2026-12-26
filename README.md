# Oliver NES + SNES

Emulador de Nintendinho e Super Nintendo para Android 8 ou posterior, com controles multitoque e modo paisagem. Roda localmente em uma WebView com o [JSNES 3.1.0](https://github.com/bfirsh/jsnes) (Apache 2.0). O APK dispensa conexão de internet.

O Super Nintendo usa [Snes9x](https://github.com/snes9xgit/snes9x) via [snes9x-wasm 0.3.1](https://github.com/wasm-gaming/snes9x-wasm), incorporado ao HTML e inicializado apenas ao abrir um jogo de SNES. É necessário que a WebView suporte WebAssembly. Distribuição para uso pessoal e não comercial, conforme a [licença do Snes9x](LICENSE-Snes9x.txt).

## Instalação

1. Baixe [Oliver-NES.apk](https://github.com/halan/oliver-emulator/releases/latest/download/Oliver-NES.apk) no tablet e instale.
2. Toque em **Abrir ROM ou ZIP**. Escolha um arquivo NES (.nes até 4 MB), SNES (.sfc ou .smc até 8 MB) ou um ZIP sem senha de até 16 MB. Se houver vários jogos, selecione um na lista. A extração ocorre no aparelho com [fflate](https://github.com/101arrowz/fflate) (MIT). O APK público não contém jogos.
3. Toque em **Jogar** e use **Start** na tela do jogo. Para trocar de jogo, toque em **ROM**.

O app tenta guardar a última ROM no armazenamento local da WebView. O progresso da partida se perde ao encerrar o app. A compatibilidade depende do mapper e da versão da WebView.

## Desenvolvimento

Com Node.js 22 ou mais recente, execute `npm ci` e `npm run build`. Abra Oliver.html no navegador. As setas movem o personagem, X e Z acionam A e B, Enter aciona Start, Shift aciona Select e espaço pausa. No SNES, S e A acionam X e Y. Q e W acionam L e R. O app limita a execução a um quadro por atualização da tela e descarta atrasos acumulados. O NES tem alvo de 60 quadros por segundo. O SNES usa a frequência PAL ou NTSC informada pelo núcleo.

Para Android, configure JAVA_HOME (JDK 17) e ANDROID_HOME (SDK 35 e Build Tools 35.0.0). Execute `bash android/build.sh`. O resultado fica em dist/Oliver-NES.apk. Guarde uma cópia privada de .android-signing para assinar atualizações.

Para uso local com Super Mario Bros. 3 (USA Rev 1), passe o caminho do arquivo .nes ou .zip com uma única ROM como argumento a `npm run build --` ou a `bash android/build.sh`. Essa variante inclui a ROM. Ambas as versões reconhecem essa revisão e avançam a abertura silenciosa ao tocar em Jogar. Mantenha esses arquivos privados. As duas variantes usam o mesmo identificador de aplicativo.

## Testes

Instale o Chromium com `npx playwright-core install chromium`. Gere a variante pessoal do HTML e rode `npm run check` para testar o jogo, multitoque e pausa. Com ambos os APKs gerados, o teste também confere a seleção e reabertura da ROM no HTML extraído do APK público.

O teste de ritmo simula 60, 90 e 120 Hz e uma interrupção. O cartucho sintético de SNES em `test-cartridge.js` muda a cor de fundo de acordo com o controle. Para testar no AVD 1280 × 800, gere o APK público, execute `node test-cartridge.js` e rode `npm run check -- --android dist/test.zip` com Python 3 e Pillow disponíveis.

## Áudio

Antes de abrir o jogo, toque em **Teste de som**. Compare o bipe em **Android** e **Web Audio**. O último modo selecionado fica salvo. O painel mostra o volume de mídia e, quando disponível, a saída do Android.

O APK envia o som do jogo ao AudioTrack do Android a 48 kHz. As teclas de volume ajustam a mídia durante o jogo. Se a saída nativa falhar ao iniciar, o app tenta Web Audio. Toque em **Ativar som** se o navegador suspender o áudio.

Para testar com um dispositivo virtual Android, configure ANDROID_HOME, ANDROID_AVD_HOME e AVD_NAME. Gere o APK pessoal e execute `npm run check -- --android`. Para testar o APK público com a ROM de teste, use `npm run check -- --android caminho/arquivo.zip`. O teste abre uma instância temporária do AVD na porta 5584 e verifica a saída de áudio no sistema.
