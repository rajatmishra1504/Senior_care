Vue.component('video-call', {
  props: ['userId', 'callType', 'demoMode'],
  data() {
    return {
      isCallActive: false,
      isCallIncoming: false,
      callStartTime: null,
      callDuration: '00:00',
      isMuted: false,
      isVideoOff: false,
      isScreenSharing: false,
      connectionStatus: 'disconnected', // disconnected, connecting, connected
      localStream: null,
      remoteStream: null,
      peerConnection: null,
      socket: null,
      
      // Demo data
      demoUser: {
        name: 'Senior User',
        avatar: '/static/profile-placeholder.svg',
        status: 'online'
      },
      
      // Call statistics
      callStats: {
        quality: 'excellent',
        duration: 0,
        participants: 2
      },
      
      // Settings
      settings: {
        camera: true,
        microphone: true,
        speaker: true,
        quality: 'high'
      }
    };
  },
  
  async mounted() {
    if (this.demoMode) {
      await this.initDemoMode();
    } else {
      await this.initRealCall();
    }
    
    // Update call duration every second
    setInterval(() => {
      if (this.isCallActive && this.callStartTime) {
        const now = new Date();
        const duration = Math.floor((now - this.callStartTime) / 1000);
        this.callStats.duration = duration;
        this.callDuration = this.formatDuration(duration);
      }
    }, 1000);
  },
  
  beforeDestroy() {
    this.endCall();
  },
  
  methods: {
    async initDemoMode() {
      console.log('Initializing demo mode...');
      // Simulate incoming call in demo mode
      setTimeout(() => {
        this.simulateIncomingCall();
      }, 2000);
    },
    
    async initRealCall() {
      try {
        // Initialize Socket.IO connection
        this.socket = io();
        
        // Set up WebRTC
        await this.setupWebRTC();
        
        // Set up socket event listeners
        this.setupSocketListeners();
        
      } catch (error) {
        console.error('Error initializing call:', error);
        this.showError('Failed to initialize calling system');
      }
    },
    
    async setupWebRTC() {
      // Configure WebRTC
      const configuration = {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' }
        ]
      };
      
      this.peerConnection = new RTCPeerConnection(configuration);
      
      // Handle remote stream
      this.peerConnection.ontrack = (event) => {
        console.log('Received remote stream');
        this.remoteStream = event.streams[0];
        const remoteVideo = this.$refs.remoteVideo;
        if (remoteVideo) {
          remoteVideo.srcObject = this.remoteStream;
        }
      };
      
      // Handle ICE candidates
      this.peerConnection.onicecandidate = (event) => {
        if (event.candidate && this.socket) {
          this.socket.emit('ice_candidate', {
            candidate: event.candidate,
            to_user_id: this.userId
          });
        }
      };
      
      // Handle connection state changes
      this.peerConnection.onconnectionstatechange = () => {
        const state = this.peerConnection.connectionState;
        console.log('Connection state:', state);
        this.connectionStatus = state;
        
        if (state === 'connected') {
          this.callStats.quality = 'excellent';
        } else if (state === 'disconnected' || state === 'failed') {
          this.endCall();
        }
      };
    },
    
    setupSocketListeners() {
      if (!this.socket) return;
      
      // Incoming call
      this.socket.on('receive_call_offer', (data) => {
        console.log('Received call offer:', data);
        this.handleIncomingCall(data);
      });
      
      // Call answered
      this.socket.on('receive_call_answer', (data) => {
        console.log('Call answered:', data);
        this.handleCallAnswer(data);
      });
      
      // ICE candidate received
      this.socket.on('ice_candidate', (data) => {
        if (this.peerConnection) {
          this.peerConnection.addIceCandidate(new RTCIceCandidate(data.candidate));
        }
      });
      
      // Call ended
      this.socket.on('call_ended', (data) => {
        console.log('Call ended by remote user');
        this.endCall();
      });
    },
    
    async startCall() {
      try {
        if (this.demoMode) {
          return this.startDemoCall();
        }
        
        // Get user media
        const constraints = {
          video: this.callType === 'video',
          audio: true
        };
        
        this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
        
        // Add stream to peer connection
        this.localStream.getTracks().forEach(track => {
          this.peerConnection.addTrack(track, this.localStream);
        });
        
        // Display local video
        if (this.$refs.localVideo) {
          this.$refs.localVideo.srcObject = this.localStream;
        }
        
        // Create offer
        const offer = await this.peerConnection.createOffer();
        await this.peerConnection.setLocalDescription(offer);
        
        // Send offer through socket
        this.socket.emit('call_offer', {
          offer: offer,
          to_user_id: this.userId,
          call_type: this.callType
        });
        
        this.isCallActive = true;
        this.callStartTime = new Date();
        this.connectionStatus = 'connecting';
        
      } catch (error) {
        console.error('Error starting call:', error);
        this.showError('Failed to start call. Please check your camera/microphone permissions.');
      }
    },
    
    startDemoCall() {
      this.isCallActive = true;
      this.callStartTime = new Date();
      this.connectionStatus = 'connected';
      
      // Simulate getting local media in demo mode
      this.simulateLocalVideo();
      this.simulateRemoteVideo();
      
      this.showSuccess('Demo call started successfully!');
    },
    
    simulateIncomingCall() {
      this.isCallIncoming = true;
      
      // Play ringtone (optional)
      this.playRingtone();
      
      // Auto-accept after 5 seconds in demo mode
      setTimeout(() => {
        if (this.isCallIncoming) {
          this.acceptCall();
        }
      }, 5000);
    },
    
    simulateLocalVideo() {
      // Create a canvas for demo local video
      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 240;
      const ctx = canvas.getContext('2d');
      
      // Draw a simple animated pattern
      const animate = () => {
        if (!this.isCallActive) return;
        
        const time = Date.now() * 0.001;
        ctx.fillStyle = `hsl(${(time * 50) % 360}, 70%, 50%)`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.fillStyle = 'white';
        ctx.font = '20px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('Demo Local Video', canvas.width / 2, canvas.height / 2);
        
        requestAnimationFrame(animate);
      };
      
      animate();
      
      if (this.$refs.localVideo) {
        this.$refs.localVideo.srcObject = canvas.captureStream(30);
      }
    },
    
    simulateRemoteVideo() {
      // Create a canvas for demo remote video
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const ctx = canvas.getContext('2d');
      
      // Draw a different animated pattern
      const animate = () => {
        if (!this.isCallActive) return;
        
        const time = Date.now() * 0.002;
        ctx.fillStyle = `hsl(${(time * 30 + 180) % 360}, 60%, 40%)`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.fillStyle = 'white';
        ctx.font = '30px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('Demo Remote Video', canvas.width / 2, canvas.height / 2);
        ctx.fillText(this.demoUser.name, canvas.width / 2, canvas.height / 2 + 40);
        
        requestAnimationFrame(animate);
      };
      
      animate();
      
      if (this.$refs.remoteVideo) {
        this.$refs.remoteVideo.srcObject = canvas.captureStream(30);
      }
    },
    
    async acceptCall() {
      try {
        this.isCallIncoming = false;
        
        if (this.demoMode) {
          return this.startDemoCall();
        }
        
        // Get user media
        const constraints = {
          video: this.callType === 'video',
          audio: true
        };
        
        this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
        
        // Add stream to peer connection
        this.localStream.getTracks().forEach(track => {
          this.peerConnection.addTrack(track, this.localStream);
        });
        
        // Display local video
        if (this.$refs.localVideo) {
          this.$refs.localVideo.srcObject = this.localStream;
        }
        
        this.isCallActive = true;
        this.callStartTime = new Date();
        this.connectionStatus = 'connected';
        
      } catch (error) {
        console.error('Error accepting call:', error);
        this.showError('Failed to accept call');
      }
    },
    
    rejectCall() {
      this.isCallIncoming = false;
      
      if (this.socket) {
        this.socket.emit('call_rejected', {
          to_user_id: this.userId
        });
      }
      
      this.showInfo('Call rejected');
    },
    
    endCall() {
      this.isCallActive = false;
      this.isCallIncoming = false;
      this.connectionStatus = 'disconnected';
      
      // Stop local stream
      if (this.localStream) {
        this.localStream.getTracks().forEach(track => track.stop());
        this.localStream = null;
      }
      
      // Close peer connection
      if (this.peerConnection) {
        this.peerConnection.close();
      }
      
      // Notify remote user
      if (this.socket && !this.demoMode) {
        this.socket.emit('end_call', {
          to_user_id: this.userId
        });
      }
      
      // Clear video elements
      if (this.$refs.localVideo) {
        this.$refs.localVideo.srcObject = null;
      }
      if (this.$refs.remoteVideo) {
        this.$refs.remoteVideo.srcObject = null;
      }
      
      this.showInfo('Call ended');
    },
    
    toggleMute() {
      this.isMuted = !this.isMuted;
      
      if (this.localStream) {
        const audioTrack = this.localStream.getAudioTracks()[0];
        if (audioTrack) {
          audioTrack.enabled = !this.isMuted;
        }
      }
      
      this.showInfo(this.isMuted ? 'Microphone muted' : 'Microphone unmuted');
    },
    
    toggleVideo() {
      this.isVideoOff = !this.isVideoOff;
      
      if (this.localStream) {
        const videoTrack = this.localStream.getVideoTracks()[0];
        if (videoTrack) {
          videoTrack.enabled = !this.isVideoOff;
        }
      }
      
      this.showInfo(this.isVideoOff ? 'Camera turned off' : 'Camera turned on');
    },
    
    async toggleScreenShare() {
      try {
        if (this.demoMode) {
          this.isScreenSharing = !this.isScreenSharing;
          this.showInfo(this.isScreenSharing ? 'Screen sharing started (Demo)' : 'Screen sharing stopped (Demo)');
          return;
        }
        
        if (!this.isScreenSharing) {
          // Start screen sharing
          const screenStream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: true
          });
          
          // Replace video track
          const videoTrack = screenStream.getVideoTracks()[0];
          const sender = this.peerConnection.getSenders().find(s => 
            s.track && s.track.kind === 'video'
          );
          
          if (sender) {
            await sender.replaceTrack(videoTrack);
          }
          
          this.isScreenSharing = true;
          this.showInfo('Screen sharing started');
          
          // Handle screen share end
          videoTrack.onended = () => {
            this.stopScreenShare();
          };
          
        } else {
          this.stopScreenShare();
        }
      } catch (error) {
        console.error('Error toggling screen share:', error);
        this.showError('Failed to start screen sharing');
      }
    },
    
    async stopScreenShare() {
      try {
        // Get camera stream back
        const cameraStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false
        });
        
        const videoTrack = cameraStream.getVideoTracks()[0];
        const sender = this.peerConnection.getSenders().find(s => 
          s.track && s.track.kind === 'video'
        );
        
        if (sender) {
          await sender.replaceTrack(videoTrack);
        }
        
        this.isScreenSharing = false;
        this.showInfo('Screen sharing stopped');
        
      } catch (error) {
        console.error('Error stopping screen share:', error);
      }
    },
    
    formatDuration(seconds) {
      const mins = Math.floor(seconds / 60);
      const secs = seconds % 60;
      return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    },
    
    playRingtone() {
      // Create a simple beep sound for demo
      if (typeof AudioContext !== 'undefined') {
        const audioContext = new AudioContext();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        gainNode.gain.value = 0.1;
        
        oscillator.start();
        setTimeout(() => oscillator.stop(), 1000);
      }
    },
    
    showSuccess(message) {
      console.log('SUCCESS:', message);
      // You can integrate with your notification system here
    },
    
    showError(message) {
      console.error('ERROR:', message);
      // You can integrate with your notification system here
    },
    
    showInfo(message) {
      console.log('INFO:', message);
      // You can integrate with your notification system here
    }
  },
  
  template: `
    <div class="video-call-container" style="position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: #1a1a1a; z-index: 9999;">
      
      <!-- Incoming Call Screen -->
      <div v-if="isCallIncoming" class="incoming-call-screen d-flex flex-column justify-content-center align-items-center h-100">
        <div class="text-center text-white">
          <img :src="demoUser.avatar" width="120" height="120" class="rounded-circle mb-4 shadow-lg">
          <h2 class="mb-2">{{ demoUser.name }}</h2>
          <p class="mb-4 text-muted">{{ callType === 'video' ? 'Video' : 'Voice' }} call incoming...</p>
          
          <div class="call-controls">
            <button @click="rejectCall" class="btn btn-danger btn-lg rounded-circle me-4" style="width: 70px; height: 70px;">
              <i class="fas fa-phone-slash fa-2x"></i>
            </button>
            <button @click="acceptCall" class="btn btn-success btn-lg rounded-circle" style="width: 70px; height: 70px;">
              <i class="fas fa-phone fa-2x"></i>
            </button>
          </div>
        </div>
      </div>
      
      <!-- Active Call Screen -->
      <div v-else-if="isCallActive" class="active-call-screen h-100 d-flex flex-column">
        
        <!-- Call Header -->
        <div class="call-header d-flex justify-content-between align-items-center p-3 bg-dark text-white">
          <div class="call-info">
            <h5 class="mb-0">{{ demoUser.name }}</h5>
            <small class="text-muted">{{ callDuration }} • {{ connectionStatus }}</small>
          </div>
          
          <div class="call-stats d-flex align-items-center">
            <span class="badge bg-success me-2">{{ callStats.quality }}</span>
            <span class="badge bg-info">{{ callStats.participants }} participants</span>
          </div>
        </div>
        
        <!-- Video Area -->
        <div class="video-area flex-grow-1 position-relative">
          
          <!-- Remote Video (Main) -->
          <video ref="remoteVideo" autoplay playsinline muted 
                 class="remote-video w-100 h-100" 
                 style="object-fit: cover; background: #2a2a2a;">
          </video>
          
          <!-- Local Video (Picture in Picture) -->
          <div class="local-video-container position-absolute" 
               style="top: 20px; right: 20px; width: 200px; height: 150px; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.3);">
            <video ref="localVideo" autoplay playsinline muted 
                   class="local-video w-100 h-100" 
                   style="object-fit: cover; background: #1a1a1a;">
            </video>
            
            <!-- Local Video Overlay -->
            <div v-if="isVideoOff" class="position-absolute top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center bg-dark">
              <i class="fas fa-video-slash text-white"></i>
            </div>
          </div>
          
          <!-- Connection Status Overlay -->
          <div v-if="connectionStatus === 'connecting'" 
               class="position-absolute top-50 start-50 translate-middle text-center text-white">
            <div class="spinner-border mb-3" role="status"></div>
            <p>Connecting...</p>
          </div>
          
        </div>
        
        <!-- Call Controls -->
        <div class="call-controls-bar d-flex justify-content-center align-items-center p-4 bg-dark">
          <div class="d-flex gap-3">
            
            <!-- Mute Button -->
            <button @click="toggleMute" 
                    :class="['btn btn-lg rounded-circle', isMuted ? 'btn-danger' : 'btn-secondary']"
                    style="width: 60px; height: 60px;"
                    :title="isMuted ? 'Unmute' : 'Mute'">
              <i :class="['fas fa-2x', isMuted ? 'fa-microphone-slash' : 'fa-microphone']"></i>
            </button>
            
            <!-- Video Toggle Button -->
            <button v-if="callType === 'video'" 
                    @click="toggleVideo" 
                    :class="['btn btn-lg rounded-circle', isVideoOff ? 'btn-danger' : 'btn-secondary']"
                    style="width: 60px; height: 60px;"
                    :title="isVideoOff ? 'Turn on camera' : 'Turn off camera'">
              <i :class="['fas fa-2x', isVideoOff ? 'fa-video-slash' : 'fa-video']"></i>
            </button>
            
            <!-- Screen Share Button -->
            <button @click="toggleScreenShare" 
                    :class="['btn btn-lg rounded-circle', isScreenSharing ? 'btn-primary' : 'btn-secondary']"
                    style="width: 60px; height: 60px;"
                    title="Share screen">
              <i class="fas fa-2x fa-desktop"></i>
            </button>
            
            <!-- End Call Button -->
            <button @click="endCall" 
                    class="btn btn-danger btn-lg rounded-circle mx-3"
                    style="width: 70px; height: 70px;"
                    title="End call">
              <i class="fas fa-2x fa-phone-slash"></i>
            </button>
            
            <!-- Settings Button -->
            <button class="btn btn-secondary btn-lg rounded-circle" 
                    style="width: 60px; height: 60px;"
                    title="Settings">
              <i class="fas fa-2x fa-cog"></i>
            </button>
            
          </div>
        </div>
        
      </div>
      
      <!-- Call Setup Screen -->
      <div v-else class="call-setup-screen d-flex flex-column justify-content-center align-items-center h-100 text-white">
        
        <div class="text-center mb-5">
          <h2 class="mb-3">
            <i class="fas fa-video me-2" style="color: #6f42c1;"></i>
            {{ demoMode ? 'Demo ' : '' }}Video Call
          </h2>
          <p class="text-muted">{{ demoMode ? 'This is a demo of the calling feature' : 'Ready to start your call' }}</p>
        </div>
        
        <!-- User Info -->
        <div class="card bg-dark border-0 shadow-lg mb-4" style="width: 400px;">
          <div class="card-body text-center">
            <img :src="demoUser.avatar" width="80" height="80" class="rounded-circle mb-3">
            <h5 class="text-white">{{ demoUser.name }}</h5>
            <span class="badge bg-success">{{ demoUser.status }}</span>
          </div>
        </div>
        
        <!-- Call Options -->
        <div class="call-options mb-4">
          <button @click="callType = 'video'; startCall()" 
                  class="btn btn-primary btn-lg me-3"
                  style="border-radius: 12px; padding: 15px 30px;">
            <i class="fas fa-video me-2"></i>
            Video Call
          </button>
          
          <button @click="callType = 'audio'; startCall()" 
                  class="btn btn-outline-light btn-lg"
                  style="border-radius: 12px; padding: 15px 30px;">
            <i class="fas fa-phone me-2"></i>
            Voice Call
          </button>
        </div>
        
        <!-- Demo Mode Notice -->
        <div v-if="demoMode" class="alert alert-info" style="width: 400px;">
          <i class="fas fa-info-circle me-2"></i>
          <strong>Demo Mode:</strong> This is a demonstration of the calling feature with simulated video streams.
        </div>
        
      </div>
      
    </div>
  `
});
