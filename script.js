// Telegram Web App SDK initialization
const tg = window.Telegram?.WebApp || {};
tg.expand();

// State
let currentSearchType = 'crypto'; // 'crypto' or 'stock'

// DOM Elements
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const spinner = document.getElementById('spinner');
const resultsSection = document.getElementById('resultsSection');
const resultsContainer = document.getElementById('resultsContainer');
const errorSection = document.getElementById('errorSection');
const errorText = document.getElementById('errorText');
const welcomeSection = document.getElementById('welcomeSection');
const userInfo = document.getElementById('userInfo');
const closeBtn = document.getElementById('closeBtn');
const typeButtons = document.querySelectorAll('.type-btn');

// Initialize Telegram theme
if (tg.colorScheme) {
    document.documentElement.style.setProperty('--tg-color-scheme', tg.colorScheme);
}

// Get user data from Telegram initData
function getUserData() {
    const initData = tg.initData || {};
    const user = initData.user || {};

    if (user.first_name || user.username) {
        const name = user.first_name || user.username;
        userInfo.innerHTML = `<p>Привет, <span class="user-name">${escapeHtml(name)}</span>! 👋</p>`;
    }
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Format currency
function formatCurrency(value, currency = 'USD') {
    if (value === null || value === undefined) return 'N/A';

    const formatter = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

    try {
        return formatter.format(value);
    } catch (e) {
        return `$${value.toFixed(2)}`;
    }
}

// Format percentage
function formatPercentage(value) {
    if (value === null || value === undefined) return 'N/A';
    return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
}

// Get time ago string
function getTimeAgo(date) {
    const seconds = Math.floor((new Date() - date) / 1000);
    if (seconds < 60) return 'только что';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} мин назад`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} ч назад`;
    return `${Math.floor(hours / 24)} дн назад`;
}

// Show/hide loading state
function setLoading(loading) {
    searchBtn.disabled = loading;
    if (loading) {
        searchBtn.classList.add('loading');
    } else {
        searchBtn.classList.remove('loading');
    }
}

// Show error
function showError(message) {
    errorText.textContent = message;
    errorSection.style.display = 'block';
    resultsSection.style.display = 'none';
}

// Hide error
function hideError() {
    errorSection.style.display = 'none';
}

// Show results
function showResults() {
    resultsSection.style.display = 'block';
    errorSection.style.display = 'none';
}

// Clear results
function clearResults() {
    resultsContainer.innerHTML = '';
}

// CoinGecko API - Search cryptocurrencies
async function searchCrypto(query) {
    try {
        // First, search for coins by name/symbol
        const searchUrl = `https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(query)}`;
        const searchResponse = await fetch(searchUrl);

        if (!searchResponse.ok) {
            throw new Error(`Ошибка поиска: ${searchResponse.status}`);
        }

        const searchData = await searchResponse.json();

        if (!searchData.coins || searchData.coins.length === 0) {
            return [];
        }

        // Get detailed data for the top results (max 5)
        const coinIds = searchData.coins.slice(0, 5).map(coin => coin.id).join(',');
        const marketsUrl = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${coinIds}&sparkline=false`;
        const marketsResponse = await fetch(marketsUrl);

        if (!marketsResponse.ok) {
            throw new Error(`Ошибка получения данных: ${marketsResponse.status}`);
        }

        const marketsData = await marketsResponse.json();

        return marketsData.map(coin => ({
            type: 'crypto',
            id: coin.id,
            name: coin.name,
            symbol: coin.symbol.toUpperCase(),
            price: coin.current_price,
            change24h: coin.price_change_percentage_24h,
            marketCap: coin.market_cap,
            volume: coin.total_volume,
            image: coin.image,
            lastUpdated: new Date(coin.last_updated)
        }));

    } catch (error) {
        console.error('Crypto search error:', error);
        throw error;
    }
}

// Stock search using Financial Modeling Prep (free tier with demo key)
// Note: This uses a demo key which has rate limits. For production, get your own API key.
async function searchStocks(query) {
    try {
        // Try to fetch from Financial Modeling Prep with demo key
        const demoKey = 'demo'; // Demo key with limited requests
        const url = `https://financialmodelingprep.com/api/v3/stock/real-time-price/${encodeURIComponent(query)}?apikey=${demoKey}`;

        const response = await fetch(url);

        if (!response.ok) {
            // If API fails, fall back to mock data
            console.warn('Stock API failed, using mock data');
            return getMockStockData(query);
        }

        const data = await response.json();

        if (!data || (Array.isArray(data) && data.length === 0)) {
            return getMockStockData(query);
        }

        // Format the response
        const stockData = Array.isArray(data) ? data[0] : data;

        return [{
            type: 'stock',
            name: stockData.name || query.toUpperCase(),
            symbol: stockData.symbol || query.toUpperCase(),
            price: stockData.price || stockData.lastPrice || 0,
            change24h: stockData.changesPercentage || 0,
            market: stockData.exchange || 'NASDAQ',
            lastUpdated: new Date()
        }];

    } catch (error) {
        console.error('Stock search error:', error);
        // Fall back to mock data
        return getMockStockData(query);
    }
}

// Mock stock data for popular stocks (used as fallback)
function getMockStockData(query) {
    const popularStocks = [
        { symbol: 'AAPL', name: 'Apple Inc.', price: 178.72, change: 1.23 },
        { symbol: 'GOOGL', name: 'Alphabet Inc.', price: 141.80, change: -0.45 },
        { symbol: 'MSFT', name: 'Microsoft Corp.', price: 378.91, change: 2.15 },
        { symbol: 'AMZN', name: 'Amazon.com Inc.', price: 155.36, change: 0.87 },
        { symbol: 'TSLA', name: 'Tesla Inc.', price: 242.84, change: -1.56 },
        { symbol: 'META', name: 'Meta Platforms', price: 485.50, change: 3.42 },
        { symbol: 'NVDA', name: 'NVIDIA Corp.', price: 875.35, change: 4.21 },
        { symbol: 'JPM', name: 'JPMorgan Chase', price: 195.43, change: 0.32 },
        { symbol: 'V', name: 'Visa Inc.', price: 279.65, change: -0.21 },
        { symbol: 'JNJ', name: 'Johnson & Johnson', price: 156.78, change: -0.67 }
    ];

    const queryUpper = query.toUpperCase();
    const matches = popularStocks.filter(stock =>
        stock.symbol.includes(queryUpper) ||
        stock.name.toLowerCase().includes(query.toLowerCase())
    );

    if (matches.length === 0) {
        // Return a generic result for unknown symbols
        return [{
            type: 'stock',
            name: `${queryUpper} Corp.`,
            symbol: queryUpper,
            price: 100 + Math.random() * 200,
            change: (Math.random() - 0.5) * 10,
            market: 'DEMO',
            lastUpdated: new Date(),
            isMock: true
        }];
    }

    return matches.map(stock => ({
        type: 'stock',
        name: stock.name,
        symbol: stock.symbol,
        price: stock.price,
        change24h: stock.change,
        market: 'NASDAQ',
        lastUpdated: new Date(),
        isMock: true
    }));
}

// Create result card HTML
function createResultCard(item) {
    const changeClass = item.change24h >= 0 ? 'positive' : 'negative';
    const changeSymbol = item.change24h >= 0 ? '▲' : '▼';
    const changeFormatted = formatPercentage(item.change24h);
    const priceFormatted = formatCurrency(item.price);
    const iconText = item.symbol.substring(0, 2).toUpperCase();
    const timeAgo = getTimeAgo(item.lastUpdated);

    return `
        <div class="result-card" data-id="${item.id || item.symbol}">
            <div class="card-header">
                <div class="card-title">
                    <div class="card-icon">${iconText}</div>
                    <div>
                        <div class="card-name">${escapeHtml(item.name)}</div>
                        <div class="card-symbol">${escapeHtml(item.symbol)}</div>
                    </div>
                </div>
                <div class="card-price">
                    <div class="price-value">${priceFormatted}</div>
                    <div class="price-change ${changeClass}">
                        ${changeSymbol} ${changeFormatted}
                    </div>
                </div>
            </div>
            <div class="card-footer">
                <span class="card-market">${item.type === 'crypto' ? 'CoinGecko' : (item.market || 'Stock')}</span>
                <span class="card-updated">Обновлено: ${timeAgo}</span>
            </div>
        </div>
    `;
}

// Perform search
async function performSearch(query) {
    if (!query.trim()) {
        showError('Введите запрос для поиска');
        return;
    }

    setLoading(true);
    hideError();
    clearResults();

    try {
        let results = [];

        if (currentSearchType === 'crypto') {
            results = await searchCrypto(query);
        } else {
            results = await searchStocks(query);
        }

        if (results.length === 0) {
            showError('Ничего не найдено. Попробуйте другой запрос.');
            setLoading(false);
            return;
        }

        // Render results
        resultsContainer.innerHTML = results.map(createResultCard).join('');
        showResults();

    } catch (error) {
        console.error('Search error:', error);
        showError(`Ошибка: ${error.message || 'Не удалось выполнить поиск'}`);
    } finally {
        setLoading(false);
    }
}

// Event Listeners
searchBtn.addEventListener('click', () => {
    performSearch(searchInput.value);
});

searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        performSearch(searchInput.value);
    }
});

// Search type toggle
typeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        typeButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentSearchType = btn.dataset.type;

        // Update placeholder
        if (currentSearchType === 'crypto') {
            searchInput.placeholder = 'Введите название (например: bitcoin, ETH, ADA)...';
        } else {
            searchInput.placeholder = 'Введите тикер (например: AAPL, GOOGL, TSLA)...';
        }

        // Clear previous results
        clearResults();
        resultsSection.style.display = 'none';
    });
});

// Close button
closeBtn.addEventListener('click', () => {
    if (tg.close) {
        tg.close();
    } else {
        // Fallback for testing in browser
        console.log('Close button clicked (Telegram SDK not available)');
        alert('В браузере закрытие невозможно. Используйте Telegram для полной функциональности.');
    }
});

// Haptic feedback for result cards (if available)
resultsContainer.addEventListener('click', (e) => {
    const card = e.target.closest('.result-card');
    if (card) {
        if (tg.hapticFeedback) {
            tg.hapticFeedback.impactOccurred('light');
        }
    }
});

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    // Initialize Telegram Web App
    if (tg.init) {
        tg.init();
    }

    getUserData();

    // Focus on search input
    searchInput.focus();

    // Enable main button if needed
    if (tg.MainButton) {
        tg.MainButton.hide();
    }
});

// Ready event from Telegram
if (tg.onEvent) {
    tg.onEvent('mainButtonClicked', () => {
        performSearch(searchInput.value);
    });
}

// Handle theme changes
if (tg.onEvent) {
    tg.onEvent('themeChanged', () => {
        // Telegram automatically updates CSS variables
        console.log('Theme changed');
    });
}
