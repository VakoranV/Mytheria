local lastShotLog = 0

CreateThread(function()
    while true do
        Wait(0)

        local ped = PlayerPedId()
        if IsPedShooting(ped) then
            local now = GetGameTimer()
            if now - lastShotLog >= 1500 then
                lastShotLog = now
                local coords = GetEntityCoords(ped)
                TriggerServerEvent('mytheria_security_logger:shotFired', GetSelectedPedWeapon(ped), {
                    x = coords.x,
                    y = coords.y,
                    z = coords.z
                })
            end
        end
    end
end)
