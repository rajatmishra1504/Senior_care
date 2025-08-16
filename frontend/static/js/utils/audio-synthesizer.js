/**
 * 🎵 Web Audio API Sound Generator for Alert System
 * Generates alert sounds programmatically when audio files are not available
 */

class AudioSynthesizer {
    constructor() {
        this.audioContext = null;
        this.initAudioContext();
    }

    /**
     * Initialize Web Audio API context
     */
    initAudioContext() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.warn('Web Audio API not supported');
        }
    }

    /**
     * Generate a gentle chime sound
     * @param {number} duration - Duration in seconds
     */
    generateGentleChime(duration = 0.5) {
        if (!this.audioContext) return null;

        return this.createTone([523.25, 659.25, 783.99], duration, 'sine', 0.3); // C-E-G chord
    }

    /**
     * Generate an urgent beep sound
     * @param {number} duration - Duration in seconds
     */
    generateUrgentBeep(duration = 0.3) {
        if (!this.audioContext) return null;

        return this.createRepeatingTone(800, duration, 'sawtooth', 0.5, 3, 0.1);
    }

    /**
     * Generate a critical alarm sound
     * @param {number} duration - Duration in seconds
     */
    generateCriticalAlarm(duration = 2.0) {
        if (!this.audioContext) return null;

        // Create alternating high-low alarm
        return this.createAlternatingTone([1000, 800], duration, 'square', 0.7, 0.2);
    }

    /**
     * Generate a reminder bell sound
     * @param {number} duration - Duration in seconds
     */
    generateReminderBell(duration = 1.0) {
        if (!this.audioContext) return null;

        return this.createTone([440], duration, 'sine', 0.4, true); // A note with decay
    }

    /**
     * Create a basic tone
     * @param {Array} frequencies - Array of frequencies to play
     * @param {number} duration - Duration in seconds
     * @param {string} waveType - Wave type (sine, square, sawtooth, triangle)
     * @param {number} volume - Volume (0-1)
     * @param {boolean} decay - Whether to apply decay envelope
     */
    createTone(frequencies, duration, waveType = 'sine', volume = 0.5, decay = false) {
        const buffer = this.audioContext.createBuffer(1, 
            this.audioContext.sampleRate * duration, 
            this.audioContext.sampleRate);
        
        const channelData = buffer.getChannelData(0);
        
        for (let i = 0; i < channelData.length; i++) {
            let sample = 0;
            
            frequencies.forEach(freq => {
                sample += Math.sin(2 * Math.PI * freq * i / this.audioContext.sampleRate);
            });
            
            sample = sample / frequencies.length; // Normalize
            
            // Apply decay envelope if requested
            if (decay) {
                const decayFactor = 1 - (i / channelData.length);
                sample *= decayFactor;
            }
            
            channelData[i] = sample * volume;
        }
        
        return buffer;
    }

    /**
     * Create repeating tone pattern
     * @param {number} frequency - Frequency in Hz
     * @param {number} toneDuration - Duration of each tone
     * @param {string} waveType - Wave type
     * @param {number} volume - Volume level
     * @param {number} repeats - Number of repetitions
     * @param {number} gap - Gap between tones in seconds
     */
    createRepeatingTone(frequency, toneDuration, waveType, volume, repeats, gap) {
        const totalDuration = repeats * (toneDuration + gap) - gap;
        const buffer = this.audioContext.createBuffer(1, 
            this.audioContext.sampleRate * totalDuration, 
            this.audioContext.sampleRate);
        
        const channelData = buffer.getChannelData(0);
        
        for (let repeat = 0; repeat < repeats; repeat++) {
            const startSample = repeat * (toneDuration + gap) * this.audioContext.sampleRate;
            const endSample = startSample + toneDuration * this.audioContext.sampleRate;
            
            for (let i = startSample; i < endSample && i < channelData.length; i++) {
                const sample = Math.sin(2 * Math.PI * frequency * (i - startSample) / this.audioContext.sampleRate);
                channelData[i] = sample * volume;
            }
        }
        
        return buffer;
    }

    /**
     * Create alternating tone alarm
     * @param {Array} frequencies - Array of frequencies to alternate between
     * @param {number} duration - Total duration
     * @param {string} waveType - Wave type
     * @param {number} volume - Volume level
     * @param {number} switchInterval - How often to switch frequencies (seconds)
     */
    createAlternatingTone(frequencies, duration, waveType, volume, switchInterval) {
        const buffer = this.audioContext.createBuffer(1, 
            this.audioContext.sampleRate * duration, 
            this.audioContext.sampleRate);
        
        const channelData = buffer.getChannelData(0);
        
        for (let i = 0; i < channelData.length; i++) {
            const timeProgress = i / this.audioContext.sampleRate;
            const freqIndex = Math.floor(timeProgress / switchInterval) % frequencies.length;
            const frequency = frequencies[freqIndex];
            
            const sample = Math.sin(2 * Math.PI * frequency * timeProgress);
            channelData[i] = sample * volume;
        }
        
        return buffer;
    }

    /**
     * Play a generated audio buffer
     * @param {AudioBuffer} buffer - Generated audio buffer
     */
    playBuffer(buffer) {
        if (!this.audioContext || !buffer) return;

        const source = this.audioContext.createBufferSource();
        source.buffer = buffer;
        source.connect(this.audioContext.destination);
        source.start();
        
        return source;
    }

    /**
     * Generate and return audio URL for use with HTML5 Audio
     * @param {string} soundType - Type of sound to generate
     */
    generateSoundDataURL(soundType) {
        let buffer;
        
        switch (soundType) {
            case 'gentle':
                buffer = this.generateGentleChime();
                break;
            case 'urgent':
                buffer = this.generateUrgentBeep();
                break;
            case 'critical':
                buffer = this.generateCriticalAlarm();
                break;
            case 'reminder':
                buffer = this.generateReminderBell();
                break;
            default:
                buffer = this.generateGentleChime();
        }
        
        if (!buffer) return null;
        
        // Convert buffer to WAV data URL
        return this.bufferToWave(buffer);
    }

    /**
     * Convert AudioBuffer to WAV data URL
     * @param {AudioBuffer} buffer - Audio buffer to convert
     */
    bufferToWave(buffer) {
        const length = buffer.length;
        const numberOfChannels = buffer.numberOfChannels;
        const sampleRate = buffer.sampleRate;
        const arrayBuffer = new ArrayBuffer(44 + length * numberOfChannels * 2);
        const view = new DataView(arrayBuffer);
        
        // WAV header
        const writeString = (offset, string) => {
            for (let i = 0; i < string.length; i++) {
                view.setUint8(offset + i, string.charCodeAt(i));
            }
        };
        
        writeString(0, 'RIFF');
        view.setUint32(4, 36 + length * numberOfChannels * 2, true);
        writeString(8, 'WAVE');
        writeString(12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, numberOfChannels, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * numberOfChannels * 2, true);
        view.setUint16(32, numberOfChannels * 2, true);
        view.setUint16(34, 16, true);
        writeString(36, 'data');
        view.setUint32(40, length * numberOfChannels * 2, true);
        
        // Convert samples to 16-bit PCM
        const channelData = buffer.getChannelData(0);
        let offset = 44;
        for (let i = 0; i < length; i++) {
            const sample = Math.max(-1, Math.min(1, channelData[i]));
            view.setInt16(offset, sample * 32767, true);
            offset += 2;
        }
        
        const blob = new Blob([arrayBuffer], { type: 'audio/wav' });
        return URL.createObjectURL(blob);
    }
}

// Global audio synthesizer instance
window.AudioSynthesizer = new AudioSynthesizer();

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AudioSynthesizer;
}
