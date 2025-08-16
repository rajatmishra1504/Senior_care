// Global Display Settings Manager
// This script manages display preferences across all pages
window.DisplaySettings = {
  // Default settings
  defaults: {
    fontSize: 'medium',
    brightness: 'normal',
    colorScheme: 'blue'
  },

  // Available options
  fontSizes: [
    { value: 'small', label: 'Small', size: '14px' },
    { value: 'medium', label: 'Medium', size: '16px' },
    { value: 'large', label: 'Large', size: '18px' },
    { value: 'xlarge', label: 'Extra Large', size: '22px' }
  ],

  brightnessLevels: [
    { value: 'low', label: 'Low', opacity: '0.8' },
    { value: 'normal', label: 'Normal', opacity: '1.0' },
    { value: 'high', label: 'High', opacity: '1.2' }
  ],

  colorSchemes: [
    { value: 'blue', label: 'Blue', primary: '#a1c4fd', secondary: '#c2e9fb' },
    { value: 'green', label: 'Green', primary: '#84fab0', secondary: '#8fd3f4' },
    { value: 'purple', label: 'Purple', primary: '#d299c2', secondary: '#fef9d7' },
    { value: 'orange', label: 'Orange', primary: '#ffeaa7', secondary: '#fab1a0' }
  ],

  // Get current settings
  getCurrentSettings() {
    return {
      fontSize: localStorage.getItem('fontSizeSetting') || this.defaults.fontSize,
      brightness: localStorage.getItem('brightnessSetting') || this.defaults.brightness,
      colorScheme: localStorage.getItem('colorSchemeSetting') || this.defaults.colorScheme
    };
  },

  // Apply settings to the page
  applySettings(settings = null) {
    const currentSettings = settings || this.getCurrentSettings();
    const root = document.documentElement;
    
    // Apply font size
    const fontSizeObj = this.fontSizes.find(f => f.value === currentSettings.fontSize);
    if (fontSizeObj) {
      root.style.setProperty('--app-font-size', fontSizeObj.size);
    }
    
    // Apply brightness
    const brightnessObj = this.brightnessLevels.find(b => b.value === currentSettings.brightness);
    if (brightnessObj) {
      root.style.setProperty('--app-brightness', brightnessObj.opacity);
    }
    
    // Apply color scheme
    const colorObj = this.colorSchemes.find(c => c.value === currentSettings.colorScheme);
    if (colorObj) {
      root.style.setProperty('--app-primary-color', colorObj.primary);
      root.style.setProperty('--app-secondary-color', colorObj.secondary);
    }

    console.log('Display settings applied:', currentSettings);
  },

  // Save a specific setting
  saveSetting(key, value) {
    localStorage.setItem(key + 'Setting', value);
    this.applySettings();
  },

  // Initialize settings on page load
  init() {
    // Apply settings immediately
    this.applySettings();
    
    // Add CSS variables to HTML if not already added
    if (!document.querySelector('#display-settings-css')) {
      const style = document.createElement('style');
      style.id = 'display-settings-css';
      style.textContent = `
        :root {
          --app-font-size: 16px;
          --app-brightness: 1.0;
          --app-primary-color: #a1c4fd;
          --app-secondary-color: #c2e9fb;
        }
        
        /* Apply settings to all pages */
        body, .container, .main-content {
          font-size: var(--app-font-size) !important;
        }
        
        /* Background gradient applications */
        .app-bg, .dashboard-bg, .settings-bg {
          background: linear-gradient(120deg, var(--app-primary-color) 0%, var(--app-secondary-color) 100%) !important;
          opacity: var(--app-brightness);
        }
      `;
      document.head.appendChild(style);
    }
  },

  // Get background style for use in templates
  getBackgroundStyle() {
    const settings = this.getCurrentSettings();
    const colorObj = this.colorSchemes.find(c => c.value === settings.colorScheme);
    const brightnessObj = this.brightnessLevels.find(b => b.value === settings.brightness);
    
    return `background: linear-gradient(120deg, ${colorObj.primary} 0%, ${colorObj.secondary} 100%); opacity: ${brightnessObj.opacity}; font-size: var(--app-font-size, 16px);`;
  }
};

// Auto-initialize when DOM is loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.DisplaySettings.init();
  });
} else {
  window.DisplaySettings.init();
}

// Listen for localStorage changes from other tabs/windows
window.addEventListener('storage', (e) => {
  if (e.key && e.key.endsWith('Setting')) {
    window.DisplaySettings.applySettings();
  }
});
