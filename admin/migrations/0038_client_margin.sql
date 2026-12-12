-- Gross margin per client, as a percentage of the sale value (what is left after the cost of the goods, before ads).
-- The client's Ringkasan uses it to show profit after ads: sales × margin − ad spend. NULL = not set, no profit shown.
ALTER TABLE clients ADD COLUMN margin_pct REAL;
