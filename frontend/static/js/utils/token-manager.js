/**
 * Token Management Utility
 * Handles JWT token refresh and authentication state
 */
class TokenManager {
  constructor() {
    this.isRefreshing = false;
    this.refreshPromise = null;
  }

  /**
   * Get the current access token
   */
  getAccessToken() {
    return sessionStorage.getItem('token') || localStorage.getItem('access_token');
  }

  /**
   * Get the refresh token
   */
  getRefreshToken() {
    return localStorage.getItem('refresh_token');
  }

  /**
   * Check if token is expired or about to expire (within 5 minutes)
   */
  isTokenExpired() {
    const expiresAt = localStorage.getItem('token_expires_at');
    if (!expiresAt) return false;
    
    const now = Date.now();
    const expiration = parseInt(expiresAt);
    const fiveMinutes = 5 * 60 * 1000; // 5 minutes in milliseconds
    
    return now >= (expiration - fiveMinutes);
  }

  /**
   * Refresh the access token using refresh token
   */
  async refreshToken() {
    // If already refreshing, return the existing promise
    if (this.isRefreshing && this.refreshPromise) {
      return this.refreshPromise;
    }

    this.isRefreshing = true;
    
    this.refreshPromise = new Promise(async (resolve, reject) => {
      try {
        const refreshToken = this.getRefreshToken();
        if (!refreshToken) {
          throw new Error('No refresh token available');
        }

        const response = await fetch('/api/v1/auth/refresh', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${refreshToken}`,
            'Content-Type': 'application/json'
          }
        });

        if (!response.ok) {
          throw new Error('Token refresh failed');
        }

        const data = await response.json();
        
        // Update stored tokens
        sessionStorage.setItem('token', data.access_token);
        localStorage.setItem('access_token', data.access_token);
        
        if (data.expires_in) {
          const expirationTime = Date.now() + (data.expires_in * 1000);
          localStorage.setItem('token_expires_at', expirationTime);
        }

        console.log('Token refreshed successfully');
        resolve(data.access_token);
        
      } catch (error) {
        console.error('Token refresh failed:', error);
        this.clearTokens();
        reject(error);
      } finally {
        this.isRefreshing = false;
        this.refreshPromise = null;
      }
    });

    return this.refreshPromise;
  }

  /**
   * Get a valid access token, refreshing if necessary
   */
  async getValidToken() {
    if (this.isTokenExpired()) {
      console.log('Token expired or expiring soon, refreshing...');
      return await this.refreshToken();
    }
    return this.getAccessToken();
  }

  /**
   * Clear all stored tokens
   */
  clearTokens() {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('role');
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('token_expires_at');
  }

  /**
   * Make an authenticated API request with automatic token refresh
   */
  async fetch(url, options = {}) {
    try {
      // Get valid token
      const token = await this.getValidToken();
      
      if (!token) {
        throw new Error('No valid token available');
      }

      // Add authorization header
      const headers = {
        ...options.headers,
        'Authorization': `Bearer ${token}`
      };

      const response = await fetch(url, {
        ...options,
        headers
      });

      // If token is invalid, try to refresh once
      if (response.status === 401 && !this.isRefreshing) {
        console.log('Received 401, attempting token refresh...');
        const newToken = await this.refreshToken();
        
        // Retry with new token
        return fetch(url, {
          ...options,
          headers: {
            ...options.headers,
            'Authorization': `Bearer ${newToken}`
          }
        });
      }

      return response;
      
    } catch (error) {
      console.error('Authenticated request failed:', error);
      throw error;
    }
  }

  /**
   * Set up automatic token refresh timer
   */
  setupAutoRefresh() {
    setInterval(async () => {
      if (this.isTokenExpired()) {
        try {
          await this.refreshToken();
        } catch (error) {
          console.error('Auto refresh failed:', error);
          // Redirect to login if refresh fails
          if (window.location.pathname !== '/login') {
            window.location.href = '/login';
          }
        }
      }
    }, 60000); // Check every minute
  }
}

// Create global instance
window.TokenManager = new TokenManager();

// Initialize auto refresh
document.addEventListener('DOMContentLoaded', () => {
  window.TokenManager.setupAutoRefresh();
});

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = TokenManager;
}
