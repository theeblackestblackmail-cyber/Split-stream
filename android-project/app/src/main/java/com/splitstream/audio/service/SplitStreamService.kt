package com.splitstream.audio.service

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import com.splitstream.audio.MainActivity
import com.splitstream.audio.R

/**
 * Persistent MediaPlayback Foreground Service (Android 14+ foregroundServiceType="mediaPlayback").
 *
 * Keeps both concurrent ExoPlayer audio pipelines alive when the screen turns off or the
 * user switches apps, and displays a compact One UI-inspired notification summarizing
 * Stream A and Stream B's active targets.
 */
class SplitStreamService : Service() {

    companion object {
        const val CHANNEL_ID = "splitstream_media_playback"
        const val NOTIFICATION_ID = 1001

        const val ACTION_UPDATE_STATE = "com.splitstream.audio.ACTION_UPDATE_STATE"
        const val ACTION_STOP_SERVICE = "com.splitstream.audio.ACTION_STOP_SERVICE"

        const val EXTRA_STREAM_A_SUMMARY = "extra_stream_a_summary"
        const val EXTRA_STREAM_B_SUMMARY = "extra_stream_b_summary"
        const val EXTRA_POD_SPLIT = "extra_pod_split"

        fun updateNotification(
            context: Context,
            streamASummary: String,
            streamBSummary: String,
            podSplitActive: Boolean
        ) {
            val intent = Intent(context, SplitStreamService::class.java).apply {
                action = ACTION_UPDATE_STATE
                putExtra(EXTRA_STREAM_A_SUMMARY, streamASummary)
                putExtra(EXTRA_STREAM_B_SUMMARY, streamBSummary)
                putExtra(EXTRA_POD_SPLIT, podSplitActive)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP_SERVICE) {
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            return START_NOT_STICKY
        }

        val summaryA = intent?.getStringExtra(EXTRA_STREAM_A_SUMMARY) ?: "Stream A · Phone Speaker"
        val summaryB = intent?.getStringExtra(EXTRA_STREAM_B_SUMMARY) ?: "Stream B · Galaxy Buds"
        val podSplit = intent?.getBooleanExtra(EXTRA_POD_SPLIT, false) ?: false

        val notification = buildCompactNotification(summaryA, summaryB, podSplit)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }

        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun buildCompactNotification(
        streamASummary: String,
        streamBSummary: String,
        podSplitActive: Boolean
    ): Notification {
        val openAppIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val stopIntent = PendingIntent.getService(
            this,
            1,
            Intent(this, SplitStreamService::class.java).apply {
                action = ACTION_STOP_SERVICE
            },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val headerTitle = if (podSplitActive) {
            "SplitStream · L/R Pod Split Active"
        } else {
            "SplitStream · Dual Output Active"
        }

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_lock_silent_mode_off)
            .setContentTitle(headerTitle)
            .setContentText("A: $streamASummary")
            .setStyle(
                NotificationCompat.InboxStyle()
                    .setBigContentTitle(headerTitle)
                    .addLine("A → $streamASummary")
                    .addLine("B → $streamBSummary")
            )
            .setContentIntent(openAppIntent)
            .addAction(0, "Open Output Panel", openAppIntent)
            .addAction(0, "Stop", stopIntent)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setCategory(NotificationCompat.CATEGORY_TRANSPORT)
            .build()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                getString(R.string.notification_channel_name),
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = getString(R.string.notification_channel_desc)
                setShowBadge(false)
            }
            val nm = getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(channel)
        }
    }
}
