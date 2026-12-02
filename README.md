# Mytheria

English: Discord security bot for the Mytheria community, plus a small FiveM resource that forwards server events. Node.js 20, Discord.js 14, Express, and Lua.

Discord tarafında koruma, moderasyon, kayıt bildirimi, ses kanalında kalma ve FiveM durum takibi var. FiveM kaynağı revive, noclip, eşya, soyma, silah, patlama ve giriş çıkış olaylarını köprüye yollar.

## Botu çalıştırma

```bash
npm install
cp .env.example .env
npm run doctor
npm start
```

`DISCORD_TOKEN`, `CLIENT_ID` ve sunucu ID'leri `.env` içine yazılır. Örnek dosyada canlı numara ve sunucu adresi yok.

Developer Portal'da Server Members Intent ve Message Content Intent açık olmalı. Bot rolü, yöneteceği rollerin üstünde olmalı.

## FiveM kaynağı

`fivem-resource/mytheria_security_logger` klasörünü sunucu `resources` dizinine koyup `server.cfg` içinden başlat. Köprü adresi ve token, bot ile aynı `.env` değerlerini kullanır.

Windows notu: `INSTALL_WINDOWS_VDS.md`.

## Lisans

MIT. Metin `LICENSE` dosyasında.
