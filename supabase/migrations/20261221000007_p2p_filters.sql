-- ============================================================================
-- Soul store v2.8 — Migration 007: Binance P2P Detailed Filters JSONB
-- ============================================================================

ALTER TABLE public.p2p_price_config
  ADD COLUMN IF NOT EXISTS filters_json jsonb NOT NULL DEFAULT '{
    "VES": {
      "tradeType": "BUY",
      "transAmount": "",
      "payTypes": [],
      "publisherType": null,
      "proMerchantAds": false,
      "shieldMerchantAds": false,
      "rows": 10,
      "marginPercent": 0
    },
    "MXN": {
      "tradeType": "BUY",
      "transAmount": "",
      "payTypes": [],
      "publisherType": null,
      "proMerchantAds": false,
      "shieldMerchantAds": false,
      "rows": 10,
      "marginPercent": 0
    }
  }'::jsonb;
