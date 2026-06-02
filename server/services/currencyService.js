const axios = require('axios');
const redis = require('../redis');           // ioredis instance from redis.js

/**
 * Get exchange rate from base to target currency.
 * Fetches from ExchangeRate-API once daily; serves from Redis cache otherwise.
 * @param {string} base   - e.g. 'USD'
 * @param {string} target - e.g. 'PKR'
 * @returns {number} conversion rate
 */
async function getRate(base, target) {
  if (base === target) return 1;

  try {
    const cacheKey = `fx:${base}:${target}`;
    const cached = await redis.get(cacheKey);
    if (cached) return parseFloat(cached);

    if (process.env.EXCHANGERATE_KEY) {
      const url = `https://v6.exchangerate-api.com/v6/${process.env.EXCHANGERATE_KEY}/pair/${base}/${target}`;
      const { data } = await axios.get(url);

      if (data.result !== 'success')
        throw new Error(`Currency fetch failed: ${data['error-type']}`);

      const rate = data.conversion_rate;
      // Cache for 24 hours (86400 seconds)
      await redis.set(cacheKey, rate.toString(), 'EX', 86400);
      return rate;
    }
  } catch (err) {
    console.error('Currency service error, using fallback rates', err.message);
  }

  // Fallback dev rates if no API key or API fails
  const rates = {
    'USD:PKR': 278.50,
    'PKR:USD': 1 / 278.50,
    'EUR:PKR': 301.20,
    'PKR:EUR': 1 / 301.20,
    'USD:EUR': 0.92,
    'EUR:USD': 1.09
  };
  
  return rates[`${base}:${target}`] || 1;
}

module.exports = { getRate };
