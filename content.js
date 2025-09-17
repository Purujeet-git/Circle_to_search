// Test content.js with comprehensive debugging

console.log('🚀 Content Script: Loading...');

// Test storage immediately
chrome.runtime.sendMessage({
  type: 'test-storage'
}, (response) => {
  if (chrome.runtime.lastError) {
    console.error('❌ Content Script: Storage test failed:', chrome.runtime.lastError);
  } else {
    console.log('✅ Content Script: Storage test successful:', response);
  }
});

// Check if we're in a restricted environment
if (typeof chrome !== 'undefined' && chrome.runtime) {
  console.log('✅ Content Script: Chrome runtime available on:', window.location.hostname);
  
  // Check if extension is already active on this page
  if (window.screenshotExtensionActive) {
    console.log('⚠️ Content Script: Extension already active on this page');
  } else {
    window.screenshotExtensionActive = true;
    createSelectionBox();
  }
} else {
  console.error('❌ Content Script: Chrome runtime not available, extension may be blocked');
}

// The function that gets executed inside the webpage
function createSelectionBox() {
  console.log('🎯 Content Script: Starting selection box creation...');
  
  // Add a visual indicator that the extension is active
  const indicator = document.createElement('div');
  indicator.id = 'screenshot-indicator';
  indicator.style.position = 'fixed';
  indicator.style.top = '10px';
  indicator.style.right = '10px';
  indicator.style.backgroundColor = '#4CAF50';
  indicator.style.color = 'white';
  indicator.style.padding = '8px 12px';
  indicator.style.borderRadius = '4px';
  indicator.style.zIndex = '1000000';
  indicator.style.fontSize = '12px';
  indicator.style.fontFamily = 'Arial, sans-serif';
  indicator.textContent = '🤖 Gemini Ready: Right-click + drag to analyze';
  indicator.style.cursor = 'pointer';
  
  // Click to test storage
  indicator.addEventListener('click', () => {
    console.log('🧪 Testing storage connection...');
    chrome.runtime.sendMessage({
      type: 'test-storage'
    }, (response) => {
      indicator.textContent = response ? '✅ Storage works!' : '❌ Storage failed';
      setTimeout(() => {
        indicator.textContent = '🤖 Gemini Ready: Right-click + drag';
      }, 2000);
    });
  });
  
  document.body.appendChild(indicator);
  console.log('✅ Content Script: Indicator added');
  
  // Remove indicator after 8 seconds
  setTimeout(() => {
    if (indicator && document.body.contains(indicator)) {
      document.body.removeChild(indicator);
    }
  }, 8000);
  
  // Message listener for service worker responses
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('📨 Content Script: Received message:', message.type);
    
    if (message.type === 'full-screenshot' && message.dataUrl && message.rect) {
      console.log('📸 Content Script: Processing screenshot...');
      console.log('📸 Content Script: Screenshot length:', message.dataUrl.length);
      console.log('📸 Content Script: Crop rectangle:', message.rect);
      
      // Show processing notification
      showNotification('🔄 Processing image...', '#2196F3');
      
      // Create image element
      const image = document.createElement('img');
      
      image.onload = () => {
        console.log('🖼️ Content Script: Image loaded, starting crop...');
        console.log('🖼️ Content Script: Image dimensions:', image.naturalWidth, 'x', image.naturalHeight);
        
        try {
          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d');
          
          // Set canvas dimensions
          canvas.width = Math.max(1, message.rect.width);
          canvas.height = Math.max(1, message.rect.height);
          
          console.log('🖼️ Content Script: Canvas size:', canvas.width, 'x', canvas.height);
          
          // Draw the cropped portion
          context.drawImage(
            image,
            message.rect.x,
            message.rect.y,
            message.rect.width,
            message.rect.height,
            0,
            0,
            message.rect.width,
            message.rect.height
          );
          
          const croppedDataUrl = canvas.toDataURL('image/png');
          console.log('✅ Content Script: Image cropped successfully');
          console.log('✅ Content Script: Cropped image length:', croppedDataUrl.length);
          console.log('✅ Content Script: Cropped prefix:', croppedDataUrl.substring(0, 50));
          
          showNotification('📤 Sending to Gemini...', '#FF9800');
          
          console.log('📤 Content Script: Sending cropped image to service worker...');
          
          chrome.runtime.sendMessage({
            type: 'cropped-image-ready',
            dataUrl: croppedDataUrl
          }, (response) => {
            if (chrome.runtime.lastError) {
              console.error('❌ Content Script: Failed to send cropped image:', chrome.runtime.lastError);
              showNotification('❌ Failed to send image', '#F44336');
            } else {
              console.log('✅ Content Script: Cropped image sent successfully:', response);
              showNotification('✅ Sent! Check popup for results', '#4CAF50');
            }
          });
          
        } catch (error) {
          console.error('❌ Content Script: Cropping error:', error);
          showNotification('❌ Image processing failed', '#F44336');
        }
      };
      
      image.onerror = () => {
        console.error('❌ Content Script: Failed to load screenshot');
        showNotification('❌ Failed to load screenshot', '#F44336');
      };
      
      console.log('📸 Content Script: Loading image...');
      image.src = message.dataUrl;
      
      sendResponse({ success: true, message: 'Processing screenshot' });
    }
    
    return true; // Keep message channel open
  });

  // Notification function
  function showNotification(text, color = '#4CAF50') {
    console.log('📢 Content Script: Showing notification:', text);
    
    // Remove existing notifications
    const existing = document.querySelectorAll('.gemini-notification');
    existing.forEach(el => el.remove());
    
    const notification = document.createElement('div');
    notification.className = 'gemini-notification';
    notification.style.cssText = `
      position: fixed;
      top: 60px;
      right: 10px;
      background-color: ${color};
      color: white;
      padding: 8px 12px;
      border-radius: 4px;
      z-index: 1000001;
      font-size: 12px;
      font-family: Arial, sans-serif;
      box-shadow: 0 2px 10px rgba(0,0,0,0.2);
      max-width: 200px;
    `;
    notification.textContent = text;
    
    document.body.appendChild(notification);
    
    // Auto-remove after 4 seconds
    setTimeout(() => {
      if (notification && document.body.contains(notification)) {
        document.body.removeChild(notification);
      }
    }, 4000);
  }

  // Selection box setup
  if (document.getElementById('selection-box-extension')) {
    console.log('⚠️ Content Script: Selection box already exists');
    return;
  }

  const box = document.createElement('div');
  box.id = 'selection-box-extension';
  box.style.cssText = `
    position: fixed;
    border: 2px solid #1a73e8;
    background-color: rgba(26, 115, 232, 0.2);
    z-index: 999999;
    pointer-events: none;
    width: 0px;
    height: 0px;
    display: none;
  `;
  document.body.appendChild(box);
  console.log('✅ Content Script: Selection box created');

  let startX, startY;
  let isDrawing = false;

  // Prevent context menu during drawing
  document.addEventListener('contextmenu', e => {
    if (isDrawing) {
      console.log('🚫 Content Script: Preventing context menu');
      e.preventDefault();
    }
  });

  // Mouse down event
  document.addEventListener('mousedown', function(e) {
    console.log('🖱️ Content Script: Mouse down - button:', e.button, 'position:', e.clientX, e.clientY);
    
    if (e.button === 2) { // Right mouse button
      console.log('✅ Content Script: Right-click detected, starting selection');
      e.preventDefault();
      isDrawing = true;
      startX = e.clientX;
      startY = e.clientY;
      
      box.style.left = `${startX}px`;
      box.style.top = `${startY}px`;
      box.style.display = 'block';
      
      document.addEventListener('mousemove', drawBox);
      document.addEventListener('mouseup', stopDrawing, { once: true });
      
      showNotification('📐 Draw selection area...', '#9C27B0');
    }
  });

  function drawBox(e) {
    if (!isDrawing) return;
    
    const currentX = e.clientX;
    const currentY = e.clientY;
    const left = Math.min(startX, currentX);
    const top = Math.min(startY, currentY);
    const width = Math.abs(startX - currentX);
    const height = Math.abs(startY - currentY);
    
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
    box.style.width = `${width}px`;
    box.style.height = `${height}px`;
  }

  function stopDrawing(e) {
    console.log('🖱️ Content Script: Mouse up at:', e.clientX, e.clientY);
    isDrawing = false;
    document.removeEventListener('mousemove', drawBox);
    
    const finalRect = box.getBoundingClientRect();
    const { x, y, width, height } = finalRect;
    
    console.log('📐 Content Script: Final selection:', { x, y, width, height });
    
    // Hide selection box
    box.style.display = 'none';
    
    // Check if selection is valid
    if (width > 10 && height > 10) {
      console.log('✅ Content Script: Valid selection, requesting screenshot');
      showNotification('📸 Taking screenshot...', '#2196F3');
      
      chrome.runtime.sendMessage({
        type: 'capture',
        rect: { x, y, width, height }
      }, (response) => {
        if (chrome.runtime.lastError) {
          console.error('❌ Content Script: Capture request failed:', chrome.runtime.lastError);
          showNotification('❌ Screenshot failed', '#F44336');
        } else {
          console.log('✅ Content Script: Capture request sent:', response);
        }
      });
    } else {
      console.log('⚠️ Content Script: Selection too small:', width, 'x', height);
      showNotification('⚠️ Selection too small (min 10x10)', '#FF9800');
    }
  }
}

console.log('✅ Content Script: Fully loaded and ready');