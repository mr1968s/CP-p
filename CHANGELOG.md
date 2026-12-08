# Changelog

## v21.1 (اصلاحات + آماده‌سازی Cloudflare Pages)
- **اصلاح بحرانی:** خطای نحوی در `sw.js` (سرویس‌ورکر هرگز ثبت نمی‌شد → آفلاین/PWA کار نمی‌کرد)
- SW: نسخهٔ کش به‌روز و افزودن ماژول‌های جاافتاده (onchain، orderbook، mtf-confluence، paper-engine)
- `index.html`: بستن دو `<span>` باز (چک‌باکس‌های «آپدیت ۶۰ث» و «زنده ۱۵ث»)
- افزودن `installBar` (کد نصب PWA به آن ارجاع می‌داد ولی در HTML نبود)
- Funding از طریق Worker پروکسی هم (در صورت تنظیم) دریافت می‌شود
- `manifest`: `start_url` و `scope` روی `/`، افزودن `id`
- `npm run check` حالا همهٔ JSها از جمله `sw.js` را بررسی می‌کند (قبلاً sw.js خارج از check بود)
- `npm run build` → پوشهٔ `dist/` فقط با فایل‌های عمومی؛ `npm run deploy` برای Cloudflare Pages
- حذف `_redirects` (Pages خودش SPA fallback دارد و این قانون خطاهای 404 فایل‌ها را پنهان می‌کرد)

## v21.0
- تحلیل تکی: خلاصه ساختار (regime/BOS/CHoCH) + هشدار شکست کاذب
- Order book در مسیر autoSingle + هشدار تعارض با سوگیری
- بک‌تست UI: جدول متریک خالص پس از کسر 0.08R هزینه

## v20.9
- falseBreakouts در structure
- applyTradeCosts در calc و advancedBacktest
- depthBias نرم در quality / Master

## v20.8
- orderbook.js + getDepth چندمنبع
- STATUS.md

## v20.7
- mtf-confluence وزن‌دار
- worker account-readonly اسکلت

## v20.2–v20.6
- 5m TF، Pro majority، paper-engine، proxy، regression tests

## v21.1.1
- Worker: `/health` بدون `symbol` دیگر ۴۰۰ نمی‌دهد؛ مسیرهای ناشناخته (مثل `/order`) قبل از اعتبارسنجی ۴۰۴ می‌گیرند

## v21.2
- calc: `floorToStep/roundToTick` (قدم لات و تیک صرافی)، `costInR`، `netRR` (R:R خالص پس از هزینه)
- calc: هشدارهای ساختاریافته (ریسک بالا، حجم صفر/سقف‌خورده، حداقل نوشنال، لیکوییدیشن قبل/نزدیک SL، هزینهٔ زیاد، R:R خالص<1، Funding)
- calc: break-even دقیق؛ Funding دارای جهت (لانگ می‌پردازد/شورت دریافت می‌کند)
- UI: ردیف R:R خالص و هشدارها در کارت پلان؛ راهنمای نصب iPhone؛ زوم فعال؛ هدف لمسی ۴۴px؛ `100dvh`
- tests/calc-validation.test.mjs (27 تست)

## v21.3 (اولویت: Cloudflare)
- `_worker.js` + `_routes.json`: پروکسی فقط‌خواندنی هم‌دامنه داخل همان ZIP (Pages Advanced Mode) — /api/health, klines, depth, premiumIndex, exchangeInfo
- کشف خودکار /api در برنامه؛ در نبود آن، بازگشت به منابع مستقیم
- فیلترهای صرافی (stepSize/tickSize/minNotional) از exchangeInfo خوانده، ۲۴ساعت کش و روی پلان اسپات/فیوچرز اعمال می‌شود
- Funding زنده (همان نماد) در پلان فیوچرز: هزینهٔ ۲۴ساعته با جهت درست
- اصلاح مهم: سرویس‌ورکر دیگر /api/* را کش نمی‌کند (قبلاً می‌توانست کندل کهنه بدهد)
- tests/worker.test.mjs (14 تست)؛ `npm run build` فایل‌های _worker.js/_routes.json را هم در dist می‌گذارد

## v21.3.1
- سازگاری با Workers Static Assets: حذف _routes.json و _worker.js از بستهٔ آپلود داشبورد؛ wrangler.toml نوع assets؛ پروکسی /api اختیاری با wrangler.proxy.toml

## v21.4
- تب ارشد: حذف فرم و اسکنر تکراری «چندتایم‌فریم»؛ حالا با «تحلیل تریدر ارشد» همان نماد/موجودی/ریسک، تأیید چندتایم‌فریمی (۵م–۱ر) هم اجرا و زیر نتیجه نمایش داده می‌شود (فقط اجرای دستی، نه رفرش خودکار)
- اسکن: چیپ جدید «همه ۴ دسته» (پیش‌فرض) = اجتماع بدون تکرار ۱۰ برتر + طلا/نفت + رمزارز/کالا + فلزات (۱۷ نماد)؛ برچسب دسته کنار نتایج کالایی؛ اصلاح انتخاب چیپ‌ها
- آنچین و مشتقات (فقط منابع عمومی رایگان): تغییر OI ۲۴س، میانگین فاندینگ ۳روزه، بیس، لانگ/شورت تریدرهای برتر، نسبت خرید/فروش تهاجمی، لیکوییدیشن‌های اخیر (OKX)، معاملات بزرگ اسپات، mempool بیت‌کوین
- نهنگ/نت‌فلو/رزرو/ETF همچنان Data Unavailable (نیازمند ارائه‌دهندهٔ پولی) و یک‌جا اعلام می‌شود
- tests/onchain.test.mjs (20 تست)
