import confetti from 'confetti';

document.addEventListener('DOMContentLoaded', function() {
    const PROXY_URL_PREFIX = 'https://corsproxy.io/?';
    const NUMBERS_API_ORIGIN = 'http://numbersapi.com/'; // The actual NumbersAPI base URL

    // Sound effects setup
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();

    async function loadSound(url) {
        const response = await fetch(url);
        const arrayBuffer = await response.arrayBuffer();
        return await audioContext.decodeAudioData(arrayBuffer);
    }

    let successBuffer, errorBuffer, copyBuffer;

    async function initializeSounds() {
        try {
            successBuffer = await loadSound('success.mp3');
            errorBuffer = await loadSound('error.mp3');
            copyBuffer = await loadSound('copy.mp3');
        } catch (e) {
            console.error('Error loading sounds:', e);
        }
    }

    function playSound(buffer) {
        if (!buffer) return;
        const source = audioContext.createBufferSource();
        source.buffer = buffer;
        source.connect(audioContext.destination);
        source.start(0);
    }

    initializeSounds();

    // Generic fact fetching function
    // relativePath: e.g., 'random/trivia', '42/math', '7/4/date'
    // factCategory: e.g., 'trivia', 'math', 'date', 'year', 'random' (used for UI display and internal logic)
    // numberDisplayValue: The explicit number/symbol to display, e.g., '42', 'π', '7/4'. If null, it will be derived.
    async function fetchFact(
        relativePath,
        displayElement,
        factNumberElement,
        factTextElement,
        factTypeElement,
        factCategory,
        numberDisplayValue = null
    ) {
        const originalApiUrl = NUMBERS_API_ORIGIN + relativePath;
        const proxyUrl = PROXY_URL_PREFIX + encodeURIComponent(originalApiUrl);

        displayElement.classList.add('loading');
        factTextElement.textContent = 'Loading...';
        factNumberElement.textContent = ''; // Clear number during loading
        factTypeElement.textContent = '';

        try {
            const response = await fetch(proxyUrl);
            if (!response.ok) {
                throw new Error(`HTTP error! Status: ${response.status}`);
            }
            const data = await response.text();

            let displayedFactNumber = numberDisplayValue; // Start with the explicit value if provided

            // If no explicit number was provided (this occurs for random facts from explore section, or when not explicitly set)
            if (displayedFactNumber === null) {
                if (relativePath.includes('random')) {
                    displayedFactNumber = 'Random'; // For fetches to a 'random' endpoint
                } else {
                    // Try to extract the number from the beginning of the API response text.
                    const numberMatch = data.match(/^([\d\.\-]+|\d{1,2}\/\d{1,2}|[a-zA-Z\d\.\-]+|[^ ]+)/);
                    if (numberMatch && numberMatch[1]) {
                        displayedFactNumber = numberMatch[1];
                    } else {
                        // Fallback: if data doesn't start with a clear number, try to extract from the original URL path
                        const urlSegments = originalApiUrl.split('/');
                        const potentialNumFromUrl = urlSegments[urlSegments.length - 2]; 
                        // Check if it looks like a number, date, or a known symbol
                        if (!isNaN(potentialNumFromUrl) || potentialNumFromUrl.includes('/') || ['pi', 'e', 'phi', 'sqrt2', 'gamma', 'c', 'g', 'alpha', 'na', '0c'].includes(potentialNumFromUrl.toLowerCase())) {
                            displayedFactNumber = potentialNumFromUrl.split('?')[0]; // Remove any query parameters
                        } else {
                            displayedFactNumber = 'Fact'; // Generic fallback if no number can be reliably determined
                        }
                    }
                }
            }
            
            factNumberElement.textContent = displayedFactNumber;
            factTextElement.textContent = data;
            factTypeElement.textContent = factCategory.charAt(0).toUpperCase() + factCategory.slice(1); // Capitalize category for display
            playSound(successBuffer);
            confetti({
                particleCount: 50,
                spread: 70,
                origin: { y: 0.6 }
            });
        } catch (error) {
            console.error('Error fetching fact:', error);
            factTextElement.textContent = 'Could not fetch a fact. Please try again later.';
            factNumberElement.textContent = 'Error';
            factTypeElement.textContent = 'Failed';
            playSound(errorBuffer);
        } finally {
            displayElement.classList.remove('loading');
        }
    }

    function getTypeFromUrl(url) {
        if (url.includes('/math')) return 'Math';
        if (url.includes('/date')) return 'Date';
        if (url.includes('/year')) return 'Year';
        if (url.includes('/trivia')) return 'Trivia';
        return 'Random'; // Default for random or unspecified
    }

    // Tab functionality for Explore Section
    const exploreTabs = document.querySelectorAll('#explore-tabs .tab');
    const tabContents = document.querySelectorAll('.tab-content');
    const factDisplays = {};

    tabContents.forEach(content => {
        const factType = content.id;
        factDisplays[factType] = {
            display: content.querySelector('.fact-display'),
            number: content.querySelector('.fact-number'),
            text: content.querySelector('.fact-text'),
            type: content.querySelector('.fact-type')
        };
    });

    exploreTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const tabId = tab.getAttribute('data-tab'); // This is the factCategory (e.g., 'trivia', 'math')

            exploreTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            tabContents.forEach(content => {
                content.classList.remove('active');
                if (content.id === tabId) {
                    content.classList.add('active');
                    const { display, number, text, type } = factDisplays[tabId];
                    const relativePath = `random/${tabId}`;
                    fetchFact(relativePath, display, number, text, type, tabId);
                }
            });
        });
    });

    // Initial fact load for the active explore tab (Trivia)
    const initialTabId = document.querySelector('#explore-tabs .tab.active').getAttribute('data-tab');
    if (initialTabId) {
        const { display, number, text, type } = factDisplays[initialTabId];
        const relativePath = `random/${initialTabId}`;
        fetchFact(relativePath, display, number, text, type, initialTabId);
    }

    // Hero search functionality
    const heroSearchBtn = document.getElementById('hero-search-btn');
    const heroSearchInput = document.getElementById('hero-search');

    heroSearchBtn.addEventListener('click', () => {
        const query = heroSearchInput.value.trim();
        let relativePath = '';
        let factCategory = 'trivia'; // Default to trivia

        if (query) {
            if (query.includes('/')) {
                // Assume date format MM/DD
                const parts = query.split('/');
                if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
                    relativePath = `${query}/date`;
                    factCategory = 'date';
                } else {
                    // Invalid date format, treat as general number
                    relativePath = `${query}/trivia`;
                }
            } else if (!isNaN(query)) {
                // Numeric input
                relativePath = `${query}/trivia`; // Default to trivia for numbers
            } else {
                // Non-numeric, non-date input - alert and treat as random trivia or error
                alert('Invalid input. Please enter a number, or date (month/day), or leave blank for a random fact.');
                relativePath = `random/trivia`; // Fallback to random trivia to avoid breaking
            }
        } else {
            relativePath = 'random/trivia';
        }

        // Find the correct tab and its fact display
        let targetTabContent = document.getElementById(factCategory);
        if (!targetTabContent) {
            targetTabContent = document.getElementById('trivia'); // Fallback to trivia if specific category not found
            factCategory = 'trivia'; // Adjust category for display
        }
        
        // Activate the corresponding tab
        exploreTabs.forEach(t => t.classList.remove('active'));
        document.querySelector(`#explore-tabs .tab[data-tab="${factCategory}"]`).classList.add('active');
        tabContents.forEach(content => content.classList.remove('active'));
        targetTabContent.classList.add('active');

        const { display, number, text, type } = factDisplays[factCategory];
        fetchFact(relativePath, display, number, text, type, factCategory, query || 'Random');
        display.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    heroSearchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            heroSearchBtn.click();
        }
    });

    // Feature card "Try It" buttons
    const factTriggerButtons = document.querySelectorAll('.fact-trigger');
    factTriggerButtons.forEach(button => {
        button.addEventListener('click', () => {
            const category = button.getAttribute('data-fact-category'); // This is the factCategory
            const targetTabContent = document.getElementById(category);
            if (targetTabContent) {
                // Ensure the correct tab is active before fetching
                exploreTabs.forEach(t => t.classList.remove('active'));
                document.querySelector(`#explore-tabs .tab[data-tab="${category}"]`).classList.add('active');
                tabContents.forEach(content => content.classList.remove('active'));
                targetTabContent.classList.add('active');

                const { display, number, text, type } = factDisplays[category];
                const relativePath = `random/${category}`;
                fetchFact(relativePath, display, number, text, type, category); // numberDisplayValue is null, will be 'Random'
            }
        });
    });

    // Preset tabs functionality
    const presetTabs = document.querySelectorAll('#preset-tabs .tab');
    const presetContents = document.querySelectorAll('.preset-content');

    presetTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const presetId = tab.getAttribute('data-preset');

            presetTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            presetContents.forEach(content => {
                content.classList.remove('active');
                if (content.id === presetId) {
                    content.classList.add('active');
                }
            });
            // Hide preset fact display when switching tabs
            document.getElementById('preset-fact').style.display = 'none';
        });
    });

    // Preset items click
    const presetItems = document.querySelectorAll('.preset-item');
    const presetFactDisplay = document.getElementById('preset-fact');
    const presetFactNumber = document.getElementById('preset-fact-number');
    const presetFactText = document.getElementById('preset-fact-text');
    const presetFactType = document.getElementById('preset-fact-type');

    presetItems.forEach(item => {
        item.addEventListener('click', () => {
            const numberForApi = item.getAttribute('data-number');
            const displayOriginalNumber = item.querySelector('.preset-number').textContent; // Use content like 'π', 'e'

            let relativePath = '';
            let factCategory = 'trivia'; // Default category

            // Determine category and relative path based on the preset's parent tab
            const parentPresetContentId = item.closest('.preset-content').id;
            if (numberForApi.includes('/')) {
                relativePath = `${numberForApi}/date`;
                factCategory = 'date';
            } else if (parentPresetContentId === 'math' || parentPresetContentId === 'science') {
                relativePath = `${numberForApi}/math`;
                factCategory = 'math';
            } else {
                relativePath = `${numberForApi}/trivia`;
                factCategory = 'trivia';
            }

            fetchFact(
                relativePath,
                presetFactDisplay,
                presetFactNumber,
                presetFactText,
                presetFactType,
                factCategory,
                displayOriginalNumber // Pass the original symbol/number from the preset item for accurate display
            );

            presetFactDisplay.style.display = 'flex';
            presetFactDisplay.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
    });

    // Copy code functionality
    const copyBtns = document.querySelectorAll('.copy-btn');

    copyBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const codeBlock = btn.nextElementSibling;
            const text = codeBlock.textContent;

            navigator.clipboard.writeText(text)
                .then(() => {
                    btn.textContent = 'Copied!';
                    playSound(copyBuffer);
                    setTimeout(() => {
                        btn.textContent = 'Copy';
                    }, 2000);
                })
                .catch(err => {
                    console.error('Failed to copy text: ', err);
                    btn.textContent = 'Failed!';
                    playSound(errorBuffer);
                    setTimeout(() => {
                        btn.textContent = 'Copy';
                    }, 2000);
                });
        });
    });

    // Smooth scrolling for navigation links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
});