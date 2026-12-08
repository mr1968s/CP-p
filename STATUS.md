# وضعیت قابلیت‌ها — Trade Designer Pro Max v21.0

معیار پذیرش: منطق عملیاتی + داده معتبر + خروجی قابل بررسی + رفتار ایمن در خطا + آزمون.

## عملیاتی با آزمون
| قابلیت | ماژول | تست |
|--------|--------|-----|
| Multi-TF 5m–1d | app/pro | mtf 9 |
| وزن‌دهی HTF | mtf-confluence | ✓ |
| BOS/CHoCH/FVG/OB/Sweep/VWAP/VP/regime | structure | 24 |
| Ensemble + quality gate | master/quality | integration |
| محاسبات Entry/SL/TP/Size/BE/Fee/Liq | calc | 45 |
| Spot no-short | calc + paper-engine | ✓ |
| Paper trail/BE/daily halt/max pos | paper-engine | 29 |
| Walk-Forward / OOS پایه | quality | — |
| Rate-limit / backoff | app | — |
| Order book depth | orderbook + getDepth | orderbook tests |
| False breakouts | structure | structure tests |
| Backtest cost haircut | calc/quality | calc tests |
| Funding/LS/OI عمومی | getX | available flags |
| Proxy فقط‌خواندنی | worker + setDataProxy | — |

## عمداً ناقص / Data Unavailable
| قابلیت | دلیل |
|--------|------|
| Whale / Netflow / Reserves / ETF / Large txs | نیاز API پولی |
| Liquidation heatmap حرفه‌ای | نیاز ارائه‌دهنده |
| اخبار جامع + مدل تأثیر CPI/FOMC | تقویم پایه فقط |
| سفارش واقعی صرافی | Worker امن + تأیید کاربر |
| Win Probability کالیبره | بدون داده مستقل نمایش داده نمی‌شود |
| Account balance live | اسکلت account-readonly بدون فعال‌سازی امضا |

## امنیت
- کلید صرافی در کلاینت ذخیره نمی‌شود
- Withdrawal هرگز درخواست نمی‌شود
- TRADING_ENABLED پیش‌فرض false
