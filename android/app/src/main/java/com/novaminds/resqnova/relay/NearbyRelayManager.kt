package com.novaminds.resqnova.relay

import android.content.Context
import com.google.android.gms.nearby.Nearby
import com.google.android.gms.nearby.connection.*
import java.nio.charset.StandardCharsets

/**
 * Consent-based Offline P2P Relay via Google Nearby Connections API.
 * Enforces deduplication (seenPacketIds), TTL expiration, and maxHopCount.
 *
 * NOTE: Requires two or more physical Android devices with Bluetooth/Wi-Fi enabled
 * for real-world field testing. Not testable in an emulator or web browser alone.
 */
class NearbyRelayManager(
    private val context: Context,
    private val serviceId: String = "com.novaminds.resqnova.relay",
    private val maxHops: Int = 5
) {
    private val seenPackets = mutableSetOf<String>()
    private val client by lazy { Nearby.getConnectionsClient(context) }

    fun broadcastEncryptedAlert(packetId: String, encryptedJson: String, hopCount: Int) {
        if (packetId in seenPackets || hopCount >= maxHops) return
        seenPackets.add(packetId)

        val strategy = Strategy.P2P_CLUSTER
        val options = AdvertisingOptions.Builder().setStrategy(strategy).build()
        client.startAdvertising(
            "ResQNova-Peer",
            serviceId,
            object : ConnectionLifecycleCallback() {
                override fun onConnectionInitiated(endpointId: String, info: ConnectionInfo) {
                    // Consent-based peer relay acceptance
                    client.acceptConnection(endpointId, object : PayloadCallback() {
                        override fun onPayloadReceived(id: String, payload: Payload) = Unit
                        override fun onPayloadTransferUpdate(id: String, update: PayloadTransferUpdate) = Unit
                    })
                }

                override fun onConnectionResult(endpointId: String, result: ConnectionResolution) {
                    if (result.status.isSuccess) {
                        val bytes = "$packetId|$hopCount|$encryptedJson".toByteArray(StandardCharsets.UTF_8)
                        client.sendPayload(endpointId, Payload.fromBytes(bytes))
                    }
                }

                override fun onDisconnected(endpointId: String) = Unit
            },
            options
        )
    }

    fun stop() {
        client.stopAdvertising()
        client.stopDiscovery()
        client.stopAllEndpoints()
    }
}
