local botEndpoint = GetConvar('mytheria_bot_endpoint', 'http://127.0.0.1:3031/fivem/log')
local botToken = GetConvar('mytheria_bot_token', '')

local function containsDiscordInvite(text)
    if not text then return false end
    text = string.lower(text)
    return string.find(text, 'discord%.gg/') ~= nil
        or string.find(text, 'discord%.com/invite/') ~= nil
        or string.find(text, 'discordapp%.com/invite/') ~= nil
end

local function identifiersToMap(identifiers)
    local mapped = {}
    for _, identifier in ipairs(identifiers or {}) do
        local prefix, value = string.match(identifier, '([^:]+):(.+)')
        if prefix and value then
            mapped[prefix] = value
        end
    end
    return mapped
end

local function playerInfo(playerId)
    local numericId = tonumber(playerId)
    if not numericId or numericId <= 0 then
        return {
            serverId = playerId or 0,
            name = 'server',
            identifiers = {}
        }
    end

    return {
        serverId = numericId,
        name = GetPlayerName(numericId) or 'unknown',
        endpoint = GetPlayerEndpoint(numericId),
        identifiers = GetPlayerIdentifiers(numericId)
    }
end

local function isOwnerDiscord(playerId)
    local ids = identifiersToMap(GetPlayerIdentifiers(playerId))
    return ids.discord == '905510931709165639'
end

local function normalizeTarget(target)
    if not target then return nil end
    if type(target) == 'number' or type(target) == 'string' then
        return playerInfo(target)
    end
    return target
end

local function sendToBot(payload)
    payload.resource = GetCurrentResourceName()
    payload.server = GetConvar('sv_hostname', 'Mytheria')
    payload.timestamp = os.time()

    if botToken == '' then
        print('[mytheria_security_logger] mytheria_bot_token convar bos, log gonderilmedi.')
        return
    end

    PerformHttpRequest(botEndpoint, function(statusCode, response)
        if statusCode < 200 or statusCode >= 300 then
            print(('[mytheria_security_logger] Bot log hatasi HTTP %s: %s'):format(statusCode, response or ''))
        end
    end, 'POST', json.encode(payload), {
        ['Content-Type'] = 'application/json',
        ['Authorization'] = 'Bearer ' .. botToken
    })
end

local function logEvent(eventName, sourcePlayer, targetPlayer, details, title, message)
    sendToBot({
        event = eventName,
        title = title or ('FiveM log: ' .. eventName),
        message = message or '',
        source = playerInfo(sourcePlayer),
        target = normalizeTarget(targetPlayer),
        details = details or {}
    })
end

exports('LogEvent', logEvent)

exports('LogRevive', function(sourcePlayer, targetPlayer, details)
    logEvent('revive', sourcePlayer, targetPlayer, details or {}, 'Revive islemi')
end)

exports('LogNoclip', function(sourcePlayer, targetPlayer, enabled, details)
    details = details or {}
    details.enabled = enabled
    logEvent('noclip', sourcePlayer, targetPlayer or sourcePlayer, details, 'Noclip islemi')
end)

exports('LogGiveItem', function(sourcePlayer, targetPlayer, itemName, amount, details)
    details = details or {}
    details.item = itemName
    details.amount = amount
    logEvent('give_item', sourcePlayer, targetPlayer, details, 'Item verme islemi')
end)

exports('LogRobbery', function(sourcePlayer, targetPlayer, details)
    logEvent('robbery', sourcePlayer, targetPlayer, details or {}, 'Soyma islemi')
end)

RegisterNetEvent('mytheria_security_logger:log', function(eventName, targetPlayer, details, title, message)
    local sourcePlayer = source
    logEvent(eventName or 'custom_event', sourcePlayer, targetPlayer, details or {}, title, message)
end)

RegisterNetEvent('mytheria_security_logger:shotFired', function(weaponHash, coords)
    local sourcePlayer = source
    logEvent('shot_fired', sourcePlayer, nil, {
        weaponHash = weaponHash,
        coords = coords
    }, 'Silah atesi')
end)

AddEventHandler('playerConnecting', function(playerName)
    local sourcePlayer = source
    SetTimeout(1000, function()
        logEvent('player_connecting', sourcePlayer, nil, {
            playerName = playerName
        }, 'Oyuncu sunucuya baglaniyor')
    end)
end)

AddEventHandler('playerDropped', function(reason)
    local sourcePlayer = source
    logEvent('player_dropped', sourcePlayer, nil, {
        reason = reason
    }, 'Oyuncu sunucudan cikti')
end)

AddEventHandler('chatMessage', function(sourcePlayer, name, message)
    if containsDiscordInvite(message) and not isOwnerDiscord(sourcePlayer) then
        CancelEvent()
        TriggerClientEvent('chat:addMessage', sourcePlayer, {
            args = { 'Mytheria', 'Discord linki paylasmak yasak.' }
        })

        logEvent('fivem_invite_blocked', sourcePlayer, nil, {
            chatName = name,
            message = message
        }, 'FiveM reklam/davet engellendi')
    end
end)

AddEventHandler('explosionEvent', function(sender, eventData)
    logEvent('explosion_event', sender, nil, eventData or {}, 'Patlama olayi')
end)

AddEventHandler('weaponDamageEvent', function(sender, eventData)
    logEvent('weapon_damage', sender, nil, eventData or {}, 'Silah hasar olayi')
end)
