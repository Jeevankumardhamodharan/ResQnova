package com.novaminds.resqnova.data

import androidx.room.*

@Entity(tableName = "offline_alert_queue")
data class QueuedEmergencyAlert(
    @PrimaryKey val packetId: String,
    val incidentCode: String,
    val encryptedPayload: String,
    val hmacSignature: String,
    val hopCount: Int = 0,
    val retryCount: Int = 0,
    val ttlMillis: Long = 3600_000L,
    val createdAtMillis: Long = System.currentTimeMillis(),
    val status: String = "queued"
)

@Dao
interface OfflineQueueDao {
    @Query("SELECT * FROM offline_alert_queue WHERE status = 'queued' ORDER BY createdAtMillis ASC")
    suspend fun getPending(): List<QueuedEmergencyAlert>

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun enqueue(alert: QueuedEmergencyAlert)

    @Query("UPDATE offline_alert_queue SET status = :status WHERE packetId = :packetId")
    suspend fun updateStatus(packetId: String, status: String)

    @Query("DELETE FROM offline_alert_queue WHERE createdAtMillis + ttlMillis < :nowMillis")
    suspend fun purgeExpired(nowMillis: Long)
}
