# Oliver NES

Emulador de Nintendinho para Android 8 ou posterior, com controles multitoque e modo paisagem. Roda localmente em uma WebView com o [JSNES 3.1.0](https://github.com/bfirsh/jsnes) (Apache 2.0). O APK dispensa conexão de internet.

## Instalação

1. Baixe [Oliver-NES.apk](https://github.com/halan/oliver-emulator/releases/latest/download/Oliver-NES.apk) no tablet e instale.
2. Toque em **Abrir .nes ou .zip**. Escolha uma ROM de até 4 MB ou um ZIP sem senha de até 16 MB. Se houver vários jogos, selecione um na lista. A extração ocorre no aparelho com [fflate](https://github.com/101arrowz/fflate) (MIT). O APK público não contém jogos.
3. Toque em **Jogar** e use **Start** na tela do jogo. Para trocar de jogo, toque em **ROM**.

O app tenta guardar a última ROM no armazenamento local da WebView. O progresso da partida se perde ao encerrar o app. A compatibilidade depende do mapper e da versão da WebView.

## Desenvolvimento

Com Node.js 22 ou mais recente, execute `npm ci` e `npm run build`. Abra Oliver.html no navegador. As setas movem o personagem, X e Z acionam A e B, Enter aciona Start, Shift aciona Select e espaço pausa.

Para Android, configure JAVA_HOME (JDK 17) e ANDROID_HOME (SDK 35 e Build Tools 35.0.0). Execute `bash android/build.sh`. O resultado fica em dist/Oliver-NES.apk. Guarde uma cópia privada de .android-signing para assinar atualizações.

Para uso local com Super Mario Bros. 3 (USA Rev 1), passe o caminho do arquivo .nes ou .zip com uma única ROM como argumento a `npm run build --` ou a `bash android/build.sh`. Essa variante avança a abertura automaticamente e inclui a ROM. Mantenha esses arquivos privados. As duas variantes usam o mesmo identificador de aplicativo.

## Testes

Instale o Chromium com `npx playwright-core install chromium`. Gere a variante pessoal do HTML e rode `npm run check` para testar o jogo, multitoque e pausa. Com ambos os APKs gerados, o teste também confere a seleção e reabertura da ROM no HTML extraído do APK público.

## Áudio

O APK envia o som do jogo ao AudioTrack do Android a 48 kHz. As teclas de volume ajustam a mídia durante o jogo. Se a saída nativa falhar ao iniciar, o app tenta Web Audio. Toque em **Ativar som** se o navegador suspender o áudio.

Para testar com um dispositivo virtual Android, configure ANDROID_HOME, ANDROID_AVD_HOME e AVD_NAME. Gere o APK pessoal e execute `npm run check -- --android`. O teste abre uma instância temporária do AVD na porta 5584 e verifica a saída de áudio no sistema.
