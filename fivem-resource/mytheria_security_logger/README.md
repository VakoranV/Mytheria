# Mytheria FiveM Log Resource

Bu resource Discord botundaki `/fivem/log` endpointine oyun ici loglari yollar.

## server.cfg

```cfg
ensure mytheria_security_logger

set mytheria_bot_endpoint "http://127.0.0.1:3031/fivem/log"
set mytheria_bot_token "ENV_DOSYASINDAKI_FIVEM_BRIDGE_TOKEN_ILE_AYNI"
```

Bot FiveM server ile ayni Windows VDS uzerindeyse `127.0.0.1` kullan. Farkli makinedeyse botun VDS IP adresini ve `FIVEM_BRIDGE_PORT` degerini yaz.

## Diger scriptlerden log gonderme

```lua
-- Revive
exports['mytheria_security_logger']:LogRevive(source, targetId, {
    reason = 'admin command'
})

-- Noclip
exports['mytheria_security_logger']:LogNoclip(source, source, true, {
    command = 'noclip'
})

-- Item verme
exports['mytheria_security_logger']:LogGiveItem(source, targetId, 'water', 5, {
    inventory = 'qb-inventory'
})

-- Soyma
exports['mytheria_security_logger']:LogRobbery(source, targetId, {
    cash = 1500
})

-- Genel log
exports['mytheria_security_logger']:LogEvent('custom_event', source, targetId, {
    anything = 'value'
}, 'Ozel olay basligi', 'Aciklama')
```

Resource otomatik olarak oyuncu giris/cikis, oyun ici Discord davet engeli, silah atesi, patlama ve silah hasar eventlerini loglar. Revive, noclip ve item verme gibi admin komutlari kullandigin admin/inventory scriptinden yukaridaki exportlarla baglanmalidir.
