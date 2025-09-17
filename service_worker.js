// Debug service_worker.js

// IMPORTANT: Replace with your actual Google AI Studio API Key
const GEMINI_API_KEY = "AIzaSyCGAE3f7do_OzhFGHglJWRLteHhmlNW5sk";
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`;

console.log('Service Worker: Script loaded and initialized');

// Create a context menu item when the extension is installed.
chrome.runtime.onInstalled.addListener(() => {
  console.log('Service Worker: Extension installed/reloaded');
  chrome.contextMenus.create({
    id: "gemini-search-selection",
    title: "Analyze selection with Gemini",
    contexts: ["page", "selection", "image"]
  });
  
  // Clear any existing storage and set a test value
  chrome.storage.local.clear(() => {
    chrome.storage.local.set({ 
      testValue: 'Service worker is working',
      timestamp: Date.now()
    }, () => {
      console.log('Service Worker: Test storage set');
    });
  });
});

// Handle extension icon click to inject content script
chrome.action.onClicked.addListener(async (tab) => {
  console.log('Service Worker: Extension icon clicked on tab:', tab.id, tab.url);
  
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js']
    });
    console.log('Service Worker: Content script injected successfully via icon click');
  } catch (error) {
    console.error('Service Worker: Failed to inject script via icon click:', error);
  }
});

// Listener for when the context menu item is clicked.
chrome.contextMenus.onClicked.addListener((info, tab) => {
  console.log('Service Worker: Context menu clicked:', info.menuItemId, 'on tab:', tab.id);
  if (info.menuItemId === "gemini-search-selection") {
    console.log('Service Worker: Context menu clicked, injecting script...');
    // Inject the content script to start the selection process.
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js']
    }).then(() => {
      console.log('Service Worker: Content script injected via context menu');
    }).catch(error => {
      console.error('Service Worker: Failed to inject script via context menu:', error);
    });
  }
});

// Listener for messages from content scripts or other parts of the extension.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('🔵 Service Worker: Received message:', {
    type: message.type,
    tabId: sender.tab?.id,
    url: sender.tab?.url?.substring(0, 50) + '...',
    timestamp: new Date().toISOString()
  });
  
  // This part takes a screenshot and sends it to the content script for cropping.
  if (message.type === 'capture' && sender.tab) {
    console.log('📸 Service Worker: Starting screenshot capture process...');
    console.log('📸 Service Worker: Capture rect:', message.rect);
    
    // Test storage before screenshot
    chrome.storage.local.set({
      captureAttempt: {
        rect: message.rect,
        timestamp: Date.now(),
        tabId: sender.tab.id
      }
    }, () => {
      console.log('📸 Service Worker: Capture attempt logged to storage');
    });
    
    chrome.tabs.captureVisibleTab(sender.tab.windowId, { format: 'png' }, (dataUrl) => {
      if (chrome.runtime.lastError) {
        console.error('❌ Service Worker: Screenshot capture failed:', chrome.runtime.lastError);
        chrome.storage.local.set({
          lastError: `Screenshot failed: ${chrome.runtime.lastError.message}`,
          timestamp: Date.now()
        });
        sendResponse({ success: false, error: chrome.runtime.lastError.message });
        return;
      }
      
      if (!dataUrl) {
        console.error('❌ Service Worker: No screenshot data received');
        chrome.storage.local.set({
          lastError: 'No screenshot data received',
          timestamp: Date.now()
        });
        sendResponse({ success: false, error: 'No screenshot data' });
        return;
      }
      
      console.log('✅ Service Worker: Screenshot captured successfully');
      console.log('✅ Service Worker: Data URL length:', dataUrl.length);
      console.log('✅ Service Worker: Data URL prefix:', dataUrl.substring(0, 50));
      
      // Store screenshot info
      chrome.storage.local.set({
        screenshotCaptured: {
          dataLength: dataUrl.length,
          timestamp: Date.now(),
          rect: message.rect
        }
      });
      
      console.log('📤 Service Worker: Sending screenshot to content script...');
      chrome.tabs.sendMessage(sender.tab.id, {
        type: 'full-screenshot',
        dataUrl: dataUrl,
        rect: message.rect
      }, (response) => {
        if (chrome.runtime.lastError) {
          console.error('❌ Service Worker: Error sending screenshot to content:', chrome.runtime.lastError);
          chrome.storage.local.set({
            lastError: `Failed to send to content: ${chrome.runtime.lastError.message}`,
            timestamp: Date.now()
          });
        } else {
          console.log('✅ Service Worker: Screenshot sent to content script successfully');
        }
      });
      
      sendResponse({ success: true, message: 'Screenshot captured and sent' });
    });
    return true; // Indicates an asynchronous response.
  } 
  
  // Receives the final cropped image from the content script.
 else if (message.type === 'cropped-image-ready') {
    console.log('Service Worker: Received cropped image. Calling Gemini API...');
    
    // Set the loading state in storage
    chrome.storage.local.set({ 
        imageDataUrl: message.dataUrl,
        analysisResult: 'loading' 
    });

    // Call the Gemini API function
    processImageWithGemini(message.dataUrl)
      .then(resultObject => { // <<-- We correctly receive resultObject here
        console.log('Service Worker: Gemini response received.', resultObject);
        
        // Store the final result object in storage.
        // The popup will get its data from here.
        chrome.storage.local.set({
          analysisResult: resultObject 
        });

        // Set the success badge on the icon
        chrome.action.setBadgeText({ text: '✓' });
        chrome.action.setBadgeBackgroundColor({ color: '#4CAF50' });

        // The old sendResponse line that caused the error has been removed.
      })
      .catch(error => {
        console.error("❌ Service Worker: Gemini API error:", error);
        const errorMsg = `Error: ${error.message}`;
        chrome.storage.local.set({
          analysisResult: { description: errorMsg, shoppingUrl: null }
        });
        
        // Set an error badge on the icon
        chrome.action.setBadgeText({ text: '!' });
        chrome.action.setBadgeBackgroundColor({ color: '#F44336' });
      });

    // Return true to indicate we will respond asynchronously
    return true;
  }
  
  // Handle test messages
  else if (message.type === 'test-storage') {
    console.log('🧪 Service Worker: Test storage message received');
    chrome.storage.local.set({
      testMessage: 'Storage is working!',
      testTimestamp: Date.now()
    }, () => {
      console.log('🧪 Service Worker: Test data stored');
      sendResponse({ success: true, message: 'Test storage completed' });
    });
    return true;
  }
});
async function processImageWithGemini(imageDataUrl) {

  // --- CHANGE #1: A new, more detailed prompt asking for a JSON response ---
  const prompt = `
    Analyze the image and respond with ONLY a valid JSON object.
    The JSON object must contain two keys: "searchQuery" and "description".
    - "searchQuery": This should be a short, effective Google search term for the image (e.g., "Nike Air Force 1 shoe" or "Eiffel Tower at night").
    - "description": This should be a detailed, user-friendly paragraph describing the image and if there is a question in the image you can answer that too.

    Example response format:
    {
      "searchQuery": "Golden Gate Bridge at sunset",
      "description": "This is a beautiful photograph of the Golden Gate Bridge in San Francisco during a vibrant sunset. The sky is filled with warm orange and pink hues, reflecting on the water below the iconic structure."
    }
  `;

  if (!imageDataUrl) {
    throw new Error("No image data provided to processImageWithGemini");
  }
  
  const parts = imageDataUrl.match(/^data:(image\/\w+);base64,(.+)$/);
  if (!parts) throw new Error("Invalid image data URL format");
  
  const mimeType = parts[1];
  const base64Data = parts[2];
  
  const requestBody = {
    contents: [{
      parts: [
        { "text": prompt},
        { "inline_data": { "mime_type": mimeType, "data": base64Data } }
      ]
    }],
    generationConfig: {
      // Added responseMimeType to encourage JSON output, though the prompt is key.
      responseMimeType: "application/json",
      maxOutputTokens: 2048,
      temperature: 0.4
    }
  };

  try {
    const response = await fetch(GEMINI_API_URL, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error('❌ Service Worker: API error response:', errorBody);
      throw new Error(`API call failed with status ${response.status}: ${errorBody}`);
    }

    const data = await response.json();
    
    if (!data.candidates || !data.candidates[0].content.parts[0].text) {
      console.error('❌ Service Worker: Invalid API response structure:', JSON.stringify(data, null, 2));
      throw new Error("Invalid API response structure.");
    }
    
    // --- CHANGE #2: We now parse the AI's text response as JSON ---
    const rawTextResponse = data.candidates[0].content.parts[0].text;
    let parsedResponse;

    try {
      parsedResponse = JSON.parse(rawTextResponse);
    } catch (e) {
      console.error("❌ Service Worker: Failed to parse JSON response from API.", rawTextResponse);
      // If parsing fails, we fall back to using the raw text as the description.
      parsedResponse = { searchQuery: rawTextResponse, description: rawTextResponse };
    }

    const description = parsedResponse.description;
    const searchQuery = parsedResponse.searchQuery;
    
    // The search URL is now built from the specific "searchQuery" field.
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`;
    
    console.log('✅ Service Worker: API call successful, parsed response.');

    // We still return an object with the same keys, so the popup needs no changes.
    return { description, searchUrl };

  } catch (error) {
    console.error('❌ Service Worker: processImageWithGemini error:', error);
    throw error;
  }
}