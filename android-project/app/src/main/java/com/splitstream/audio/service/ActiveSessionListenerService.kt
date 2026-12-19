package com.splitstream.audio.service

import android.service.notification.NotificationListenerService

/**
 * Minimal [NotificationListenerService] required by Android's [android.media.session.MediaSessionManager]
 * to query `getActiveSessions(ComponentName)` for Tier 2 external media apps (Spotify, TikTok, YouTube).
 *
 * Does not inspect or store private notification messages; only supplies the authorized ComponentName
 * token to MediaSessionManager when the user explicitly opts in via Notification Access settings.
 */
class ActiveSessionListenerService : NotificationListenerService()
