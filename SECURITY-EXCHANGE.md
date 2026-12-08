# امنیت اتصال صرافی — Trade Designer Pro Max

## قواعد غیرقابل‌مذاکره
1. **کلید API هرگز در مرورگر، LocalStorage، IndexedDB یا کد کلاینت ذخیره نمی‌شود.**
2. **مجوز Withdrawal هرگز درخواست نمی‌شود.** فقط کلید فقط‌خواندنی (Read / Market Data) در سرور.
3. **سفارش واقعی** فقط پس از:
   - تکمیل آزمون‌های واحد و یکپارچگی
   - تأیید صریح کاربر در UI
   - استقرار Worker/Backend امن با secrets در Cloudflare/Secrets Manager
4. تا آن زمان، UI باید وضعیت **Data Unavailable / Not enabled** نشان دهد — نه دکمهٔ قلابی.

## معماری پیشنهادی (فاز بعدی)
```
[Browser PWA]  --HTTPS-->  [Cloudflare Worker]
                              | secrets: EXCHANGE_API_KEY (read-only)
                              | allowlist: /balance, /positions, /orders (GET)
                              | block: withdraw, transfer, universalTransfer
                              v
                         [Exchange REST]
```

### حداقل الزامات Worker معاملاتی (هنوز پیاده نشده)
- HMAC امضا فقط روی سرور
- IP allowlist صرافی روی کلید
- Audit log تمام درخواست‌های امضاشده
- Kill-switch محیطی (`TRADING_ENABLED=false` پیش‌فرض)
- سقف ضرر روزانه و سقف تعداد سفارش در Worker

## وضعیت فعلی (v21.1)
| قابلیت | وضعیت |
|--------|--------|
| کندل عمومی (چندمنبع) | فعال در کلاینت |
| Funding / LS / OI عمومی | فعال با fallback؛ در شکست → null |
| Worker فقط‌خواندنی اسکلت | `worker/readonly-proxy.js` (بدون secret) |
| سفارش واقعی | **غیرفعال** |
| کلید در کلاینت | **ممنوع** |

## اسکلت موجود
فایل `worker/readonly-proxy.js` یک پروکسی عمومی برای klines/premiumIndex است و **عمداً** مسیر سفارش ندارد.
