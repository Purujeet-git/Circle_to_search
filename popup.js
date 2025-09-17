// popup.js (Corrected version)

document.addEventListener('DOMContentLoaded', () => {
  const loadingDiv = document.getElementById('loading');
  const resultContainer = document.getElementById('result-container');
  const placeholderDiv = document.getElementById('placeholder');
  const resultImage = document.getElementById('result-image');
  const resultText = document.getElementById('result-text');
  const searchLinkButton = document.getElementById('search-link-button');

  // Clear the notification badge when the popup is opened
  chrome.action.setBadgeText({ text: '' });

  // Check storage for the analysis result
  chrome.storage.local.get(['imageDataUrl', 'analysisResult'], (data) => {
    // If there's no image data in storage, show the default placeholder text
    if (!data.imageDataUrl) {
      placeholderDiv.classList.remove('hidden');
      return;
    }

    // If we have an image, display it and hide the placeholder
    resultImage.src = data.imageDataUrl;
    placeholderDiv.classList.add('hidden');

    // Now, check the status of the analysis result
    if (data.analysisResult === 'loading') {
      // Show the loading spinner if the API call is still in progress
      loadingDiv.classList.remove('hidden');
      resultContainer.classList.add('hidden');
    } else if (data.analysisResult && typeof data.analysisResult === 'object') {
      // The analysis is complete!
      loadingDiv.classList.add('hidden');
      resultContainer.classList.remove('hidden');

      // Get the description from the result object
      const description = data.analysisResult.description;
      
      // Use the marked.js library to convert Markdown text into styled HTML
      // This is the ONLY time we need to set the innerHTML.
      resultText.innerHTML = marked.parse(description);

      // Get the shopping URL from the result object
      const searchUrl = data.analysisResult.searchUrl;

      // Show or hide the button based on whether a URL exists
      if(searchUrl){
        shoppingLinkButton.href = searchUrl;
        shoppingLinkButton.classList.remove('hidden');
      } else {
        shoppingLinkButton.classList.add('hidden');
      }
      
      // The incorrect duplicate line has been removed from here.
    }
  });
});