/**
 * 🚨 Advanced Alert Sound System for High-Priority Notifications
 * Provides progressive alarm system with escalation for missed high-priority alerts
 */

class AlertSoundManager {
    constructor() {
        this.isPlaying = false;
        this.currentAlarm = null;
        this.escalationTimer = null;
        this.volume = 0.5;
        this.maxVolume = 0.9;
        this.escalationLevel = 0;
        this.maxEscalationLevel = 3;
        
        // Sound URLs for different alert types
        this.sounds = {
            gentle: '/static/sounds/gentle-chime.mp3',
            urgent: '/static/sounds/urgent-beep.mp3', 
            critical: '/static/sounds/critical-alarm.mp3',
            reminder: '/static/sounds/reminder-bell.mp3'
        };
        
        // Preload audio files
        this.loadSounds();
        
        // Track acknowledged alerts to prevent repetition
        this.acknowledgedAlerts = new Set();
    }

    /**
     * Preload all sound files for instant playback
     */
    loadSounds() {
        this.audioElements = {};
        Object.entries(this.sounds).forEach(([type, url]) => {
            const audio = new Audio();
            audio.preload = 'auto';
            audio.volume = this.volume;
            
            // Try to load audio file, fallback to synthesized sound
            audio.addEventListener('error', () => {
                console.log(`Audio file not found for ${type}, using synthesized sound`);
                if (window.AudioSynthesizer) {
                    const dataURL = window.AudioSynthesizer.generateSoundDataURL(type);
                    if (dataURL) {
                        audio.src = dataURL;
                    }
                }
            });
            
            audio.src = url;
            this.audioElements[type] = audio;
        });
    }

    /**
     * Play alert sound based on priority and escalation
     * @param {Object} alert - Alert object with priority and details
     * @param {string} soundType - Type of sound to play
     * @param {boolean} enableEscalation - Whether to enable progressive escalation
     */
    playAlert(alert, soundType = 'gentle', enableEscalation = false) {
        if (this.acknowledgedAlerts.has(alert.id)) {
            return; // Don't replay acknowledged alerts
        }

        this.stopCurrentAlarm();
        
        const audio = this.audioElements[soundType];
        if (!audio) {
            console.warn(`Sound type "${soundType}" not found`);
            return;
        }

        this.currentAlarm = {
            alert: alert,
            soundType: soundType,
            audio: audio,
            enableEscalation: enableEscalation
        };

        this.escalationLevel = 0;
        this.playCurrentAlarm();

        // Show browser notification
        this.showBrowserNotification(alert);

        // Enable escalation for high-priority alerts
        if (enableEscalation && alert.priority === 'High') {
            this.startEscalation();
        }
    }

    /**
     * Play the current alarm with current volume settings
     */
    playCurrentAlarm() {
        if (!this.currentAlarm) return;

        const { audio, soundType } = this.currentAlarm;
        
        // Adjust volume based on escalation level
        const escalatedVolume = Math.min(
            this.volume + (this.escalationLevel * 0.2), 
            this.maxVolume
        );
        audio.volume = escalatedVolume;

        // Play sound with repetition for urgent alerts
        audio.currentTime = 0;
        audio.play().catch(e => console.warn('Audio play failed:', e));
        
        this.isPlaying = true;

        // Repeat sound for urgent/critical alerts
        if (soundType === 'urgent' || soundType === 'critical') {
            audio.addEventListener('ended', this.handleAudioEnded.bind(this));
        }
    }

    /**
     * Handle audio playback completion for repeating sounds
     */
    handleAudioEnded() {
        if (this.isPlaying && this.currentAlarm) {
            // Repeat after short delay for urgent alerts
            setTimeout(() => {
                if (this.isPlaying) {
                    this.playCurrentAlarm();
                }
            }, 2000);
        }
    }

    /**
     * Start escalation timer for high-priority alerts
     */
    startEscalation() {
        this.escalationTimer = setInterval(() => {
            if (this.escalationLevel < this.maxEscalationLevel) {
                this.escalationLevel++;
                console.log(`Alert escalation level: ${this.escalationLevel}`);
                
                // Switch to more urgent sound at higher escalation levels
                if (this.escalationLevel === 2) {
                    this.currentAlarm.soundType = 'urgent';
                    this.currentAlarm.audio = this.audioElements['urgent'];
                } else if (this.escalationLevel === 3) {
                    this.currentAlarm.soundType = 'critical';
                    this.currentAlarm.audio = this.audioElements['critical'];
                }
                
                this.playCurrentAlarm();
            }
        }, 30000); // Escalate every 30 seconds
    }

    /**
     * Stop current alarm and clear escalation
     */
    stopCurrentAlarm() {
        if (this.currentAlarm && this.currentAlarm.audio) {
            this.currentAlarm.audio.pause();
            this.currentAlarm.audio.removeEventListener('ended', this.handleAudioEnded);
        }
        
        if (this.escalationTimer) {
            clearInterval(this.escalationTimer);
            this.escalationTimer = null;
        }
        
        this.isPlaying = false;
        this.escalationLevel = 0;
        this.currentAlarm = null;
    }

    /**
     * Acknowledge an alert to stop playing and prevent repetition
     * @param {number} alertId - ID of the alert to acknowledge
     */
    acknowledgeAlert(alertId) {
        this.acknowledgedAlerts.add(alertId);
        
        if (this.currentAlarm && this.currentAlarm.alert.id === alertId) {
            this.stopCurrentAlarm();
        }
        
        // Clean up old acknowledged alerts (keep last 100)
        if (this.acknowledgedAlerts.size > 100) {
            const alertsArray = Array.from(this.acknowledgedAlerts);
            this.acknowledgedAlerts.clear();
            alertsArray.slice(-50).forEach(id => this.acknowledgedAlerts.add(id));
        }
    }

    /**
     * Show browser notification for the alert
     * @param {Object} alert - Alert object
     */
    showBrowserNotification(alert) {
        if (!('Notification' in window)) {
            return;
        }

        if (Notification.permission === 'granted') {
            const notification = new Notification(
                `🚨 High Priority Alert: ${alert.senior_name}`, 
                {
                    body: alert.content,
                    icon: '/static/logo.png',
                    badge: '/static/logo.png',
                    requireInteraction: true, // Keeps notification until user interacts
                    silent: false // Allow notification sound
                }
            );

            notification.onclick = () => {
                window.focus();
                this.acknowledgeAlert(alert.id);
                notification.close();
            };

            // Auto-close after 10 seconds if not interacted with
            setTimeout(() => notification.close(), 10000);
        } else if (Notification.permission !== 'denied') {
            Notification.requestPermission();
        }
    }

    /**
     * Test sound system with sample alert
     * @param {string} soundType - Type of sound to test
     */
    testSound(soundType = 'gentle') {
        const testAlert = {
            id: Date.now(),
            senior_name: 'Test Senior',
            content: `Testing ${soundType} alert sound`,
            priority: soundType === 'critical' ? 'High' : 'Medium'
        };
        
        this.playAlert(testAlert, soundType, false);
        
        // Auto-stop test after 5 seconds
        setTimeout(() => {
            this.stopCurrentAlarm();
        }, 5000);
    }

    /**
     * Set volume for all sounds
     * @param {number} volume - Volume level (0.0 to 1.0)
     */
    setVolume(volume) {
        this.volume = Math.max(0, Math.min(1, volume));
        Object.values(this.audioElements).forEach(audio => {
            audio.volume = this.volume;
        });
    }

    /**
     * Get current alarm status
     */
    getStatus() {
        return {
            isPlaying: this.isPlaying,
            escalationLevel: this.escalationLevel,
            currentAlert: this.currentAlarm?.alert,
            acknowledgedCount: this.acknowledgedAlerts.size
        };
    }
}

// Global sound manager instance
window.AlertSoundManager = new AlertSoundManager();

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AlertSoundManager;
}
