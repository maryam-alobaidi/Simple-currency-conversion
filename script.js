const amountInput = document.getElementById('amountInput');
const currencySelect = document.getElementById('currencySelect');

const resultDisplay = document.getElementById('resultDisplay');
const errorMsg = document.getElementById('errorMsg');

// API endpoint for USD rates (using a reliable free service)
const API_URL = 'https://api.exchangerate-api.com/v4/latest/USD';

// Initial Currencies for the dropdown before fetching the full list
const initialCurrencies = [
    { code: 'EUR', name: 'Euro (EUR)' },
     { code: 'SAR', name: 'Saudi Riyal (SAR)' },
    { code: 'JPY', name: 'Japanese Yen (JPY)' },
    { code: 'GBP', name: 'British Pound (GBP)' },
    { code: 'EGP', name: 'Egyptian Pound (EGP)' },
    { code: 'AED', name: 'UAE Dirham (AED)' },
];

let exchangeRates = {};

/**
 * Utility function to show/hide loading state on the button.
 * ⚠️ NOTE: This function is now effectively disabled or should be replaced
 * with a method to show loading *near* the result display.
 * We keep it simple by removing its body, as button elements are gone.
 */
function setLoadingState(isLoading) {
  }

/**
 * Populates the currency dropdown with options.
 * Uses initial list and later the full list from API.
 * @param {Object} rates - Exchange rate object from API (optional).
 */
function populateCurrencies(rates = {}) {
    currencySelect.innerHTML = '';
    
    let currencyList = [...initialCurrencies];
    
    // Merge all available rates from the API
    if (Object.keys(rates).length > 0) {
        for (const code in rates) {
            if (!initialCurrencies.some(c => c.code === code) && code !== 'USD') {
                currencyList.push({ code: code, name: code });
            }
        }
    }
    
    // Sort list alphabetically by code (A-Z)
    currencyList.sort((a, b) => a.code.localeCompare(b.code));

    // Create and append option elements
    currencyList.forEach(currency => {
        const option = document.createElement('option');
        option.value = currency.code;
        option.textContent = currency.name; 
        currencySelect.appendChild(option);
    });

    // Set SAR as the default selection 
    if (currencySelect.querySelector('option[value="EUR"]')) {
         currencySelect.value = 'EUR';
    } else if (currencyList.length > 0) {
        currencySelect.value = currencyList[0].code;
    }
}

/**
 * Fetches exchange rates from the API and updates the global rates object.
 * Includes retry logic (exponential backoff).
 */
async function fetchRatesWithRetry(attempt = 1) {
    setLoadingState(true);
    const MAX_RETRIES = 3;
    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        
        if (!data || data.result === 'error' || !data.rates) {
             throw new Error('Invalid response data from API.');
        }

        // Store rates and populate the dropdown with all available rates
        exchangeRates = data.rates;
        populateCurrencies(exchangeRates);

    } catch (error) {
        console.error(`Attempt ${attempt} failed:`, error);
        
        if (attempt < MAX_RETRIES) {
            // Exponential backoff delay (2s, 4s, 8s)
            const delay = Math.pow(2, attempt) * 1000; 
            await new Promise(resolve => setTimeout(resolve, delay));
            return fetchRatesWithRetry(attempt + 1);
        } else {
            errorMsg.textContent = "Failed to fetch exchange rates after multiple attempts. Check your internet connection.";
            // Populate with only static list if API fails permanently
            populateCurrencies();
        }
    } finally {
        setLoadingState(false);
    }
}

/**
 * Performs the currency conversion based on the fetched rates.
 */
function performConversion() {
    // Reset error messages and result display
    errorMsg.textContent = "";
    resultDisplay.textContent = "0.00";
    
    const usdAmount = parseFloat(amountInput.value);
    const targetCurrency = currencySelect.value;
    
    // Input validation
    if (isNaN(usdAmount) || usdAmount <= 0) {
        errorMsg.textContent = "Please enter a valid, positive USD amount.";
        return;
    }

    const exchangeRate = exchangeRates[targetCurrency];
    
    // Rate availability check
    if (!exchangeRate) {
        errorMsg.textContent = `Error: Exchange rate for ${targetCurrency} is unavailable. Try again or choose another currency.`;
        return;
    }

    // Data processing (Transformation)
    const localAmount = usdAmount * exchangeRate;

    // Display output, formatted using US locale for number consistency
    resultDisplay.textContent = localAmount.toLocaleString('en-US', {
        style: 'currency',
        currency: targetCurrency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 4 
    });
}

// -----------------------------------------------------------
// Initialization and Event Listeners
// -----------------------------------------------------------

window.onload = async () => {
    // 1. Populate with a static list immediately
    populateCurrencies();
    
    // 2. Then, fetch real rates in the background
    await fetchRatesWithRetry();
    
    // 3. Run conversion with the initial rate 
    performConversion();
};


/**
 * يمنع الإدخال إذا تجاوز عدد الخانات الكلي (8 قبل الفاصلة)
 * ويقيد عدد المنازل العشرية (4 منازل كحد أقصى).
 */
function restrictInputLength(event) {
    // 🚀 الحد الأقصى لعدد الخانات قبل الفاصلة (مثل: 10,000,000 هو 8 خانات)
    const MAX_INTEGER_DIGITS = 8;
    // 🚀 الحد الأقصى للمنازل العشرية المطلوبة
    const MAX_DECIMAL_PLACES = 4; 

    let currentValue = amountInput.value;
    
    // تقسيم القيمة إلى جزء صحيح وجزء عشري
    const parts = currentValue.split('.');
    const integerPart = parts[0].replace(/^-/, ''); // الجزء الصحيح (مع إزالة إشارة السالب إذا كانت موجودة)
    const decimalPart = parts[1] || ''; // الجزء العشري

    // 1. تقييد الجزء الصحيح (قبل الفاصلة)
    if (integerPart.length > MAX_INTEGER_DIGITS) {
        // نمنع المستخدم من الكتابة بعد تجاوز 8 خانات
        event.preventDefault();
        // ونعيد تعيين القيمة إلى آخر قيمة صحيحة
        amountInput.value = integerPart.substring(0, MAX_INTEGER_DIGITS) + (parts.length > 1 ? '.' + decimalPart : '');
        return;
    }

    // 2. تقييد المنازل العشرية (بعد الفاصلة)
    if (decimalPart.length > MAX_DECIMAL_PLACES) {
        // نقطع الجزء العشري ليقتصر على 4 خانات
        const truncatedDecimal = decimalPart.substring(0, MAX_DECIMAL_PLACES);
        
        // نُعيد تعيين القيمة إلى القيمة المقطوعة
        amountInput.value = `${parts[0]}.${truncatedDecimal}`;
        
        
        // نمنع الحدث التالي لمنع الكتابة الإضافية
        event.preventDefault();
        return;
    }
}


// Bind the function to all relevant events for real-time conversion
amountInput.addEventListener('input', performConversion);
currencySelect.addEventListener('change', performConversion);
amountInput.addEventListener('input', restrictInputLength);
