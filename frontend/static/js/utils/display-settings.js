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
  // Sets the root text size, so the whole app (which uses rem) scales
  fontSizes: [
    { value: 'small', label: 'Small', size: '15px' },
    { value: 'medium', label: 'Medium', size: '17px' },
    { value: 'large', label: 'Large', size: '19px' },
    { value: 'xlarge', label: 'Extra Large', size: '22px' }
  ],

  brightnessLevels: [
    { value: 'low', label: 'Low', opacity: '0.8' },
    { value: 'normal', label: 'Normal', opacity: '1.0' },
    { value: 'high', label: 'High contrast', opacity: '1.0' }
  ],

  // Accent colour of the app. `accent` values meet WCAG AA on white.
  colorSchemes: [
    { value: 'blue', label: 'Teal (default)', primary: '#a1c4fd', secondary: '#c2e9fb', accent: '#0f766e', hover: '#115e59', soft: '#ccfbf1', ink: '#134e4a' },
    { value: 'green', label: 'Green', primary: '#84fab0', secondary: '#8fd3f4', accent: '#15803d', hover: '#166534', soft: '#dcfce7', ink: '#14532d' },
    { value: 'purple', label: 'Purple', primary: '#d299c2', secondary: '#fef9d7', accent: '#7e22ce', hover: '#6b21a8', soft: '#f3e8ff', ink: '#581c87' },
    { value: 'orange', label: 'Orange', primary: '#ffeaa7', secondary: '#fab1a0', accent: '#c2410c', hover: '#9a3412', soft: '#ffedd5', ink: '#7c2d12' }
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

    // Text size: scales the whole app
    const fontSizeObj = this.fontSizes.find(f => f.value === currentSettings.fontSize) || this.fontSizes[1];
    root.style.setProperty('--app-font-size', fontSizeObj.size);
    root.style.setProperty('--s-text-base', fontSizeObj.size);

    // "High" brightness = high-contrast text
    root.toggleAttribute('data-contrast', currentSettings.brightness === 'high');

    // Accent colour (light mode only; dark mode keeps its readable palette)
    const colorObj = this.colorSchemes.find(c => c.value === currentSettings.colorScheme) || this.colorSchemes[0];
    root.style.setProperty('--app-primary-color', colorObj.primary);
    root.style.setProperty('--app-secondary-color', colorObj.secondary);
    const dark = root.getAttribute('data-theme') === 'dark' ||
      (!root.getAttribute('data-theme') && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    ['--s-primary', '--s-primary-hover', '--s-primary-soft', '--s-primary-ink'].forEach(v => root.style.removeProperty(v));
    if (!dark && colorObj.value !== 'blue') {
      root.style.setProperty('--s-primary', colorObj.accent);
      root.style.setProperty('--s-primary-hover', colorObj.hover);
      root.style.setProperty('--s-primary-soft', colorObj.soft);
      root.style.setProperty('--s-primary-ink', colorObj.ink);
    }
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
        /* The Saathi design system (saathi.css) draws backgrounds;
           display settings only change text size, contrast and accent. */
        :root[data-contrast] { --s-text: #000; --s-text-2: #1f2925; --s-text-3: #34403a; --s-border: #9aa5a0; }
      `;
      document.head.appendChild(style);
    }
  },

  // Get background style for use in templates
  getBackgroundStyle() {
    return 'background: var(--s-bg);';
  }
};

// Apply the saved text size, contrast and colour on every page, at start-up
try { window.DisplaySettings.init(); } catch (e) { console.warn("Display settings not applied", e); }
