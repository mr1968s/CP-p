/* i18n — فارسی / English for Trade Designer Pro Max */
(function () {
  'use strict';

  var LANG_KEY = 'tx_lang_v1';
  var lang = 'fa';

  try {
    var s = localStorage.getItem(LANG_KEY);
    if (s === 'en' || s === 'fa') lang = s;
  } catch (e) {}

  var DICT = {
    fa: {
      app_title: 'طراح معامله Pro Max',
      app_sub: 'کریپتو · سهام · کالا · آزمایشی',
      online: 'آنلاین',
      offline: 'آفلاین',
      // nav
      nav_scan: 'اسکن',
      nav_analyze: 'تحلیل',
      nav_chart: 'نمودار',
      nav_paper: 'آزمایشی',
      nav_more: 'بیشتر',
      // home / scan
      market_status: 'وضعیت بازار',
      news_risk: 'ریسک خبری',
      scan_title: 'اسکنر بازار',
      scan_desc: 'رتبه‌بندی نسبی رمزارز، کالا و زمینهٔ تکنیکال + مشتقه + تقویم. تضمین سود نیست.',
      timeframe: 'تایم‌فریم',
      market: 'بازار',
      both: 'اسپات + فیوچرز',
      spot_only: 'فقط اسپات',
      fut_only: 'فقط فیوچرز',
      symbols: 'نمادها',
      preset_top10: '۱۰ برتر',
      preset_cmd: 'طلا+نفت',
      preset_mix: 'رمزارز+کالا',
      preset_metals: 'فلزات',
      btn_scan: 'اسکن و رتبه‌بندی',
      context: 'زمینه',
      after_scan: 'پس از اسکن…',
      // analyze
      analyze_title: 'تحلیل تک‌نماد',
      symbol: 'نماد',
      manual_candles: 'کندل دستی (اختیاری)',
      balance: 'موجودی',
      risk_pct: 'ریسک ٪',
      max_lev: 'حداکثر اهرم',
      auto_60: 'آپدیت ۶۰ث',
      btn_auto: 'دریافت و تحلیل کامل',
      btn_manual: 'تحلیل از داده دستی',
      backtest: 'بک‌تست ساده',
      min_score: 'حداقل امتیاز',
      warmup: 'Warm-up',
      run_bt: 'اجرای بک‌تست',
      // chart
      chart_title: 'نمودار کندلی',
      chart_type: 'نوع نمودار',
      smart_chart: 'هوشمند (با پلان)',
      tv_full: 'TradingView کامل',
      panel_bottom: 'پنل پایین',
      live_15: 'زنده ۱۵ث',
      hline: 'خط افقی',
      clear_lines: 'پاک‌کردن خطوط',
      reload: 'بازخوانی',
      show_on_chart: 'نمایش روی نمودار',
      paper_trade: 'معامله آزمایشی',
      full_analysis: 'تحلیل کامل',
      // paper
      paper_title: 'معامله آزمایشی',
      paper_desc: 'شبیه‌سازی با کارمزد و TP پله‌ای؛ داده فقط روی دستگاه.',
      // more hub
      more_title: 'امکانات بیشتر',
      more_desc: 'کالا، تقویم، طلای ایران، سهام/فارکس، ژورنال و راهنما.',
      gold_oil: 'طلا و نفت',
      calendar: 'تقویم خبری',
      iran_gold: 'طلای ایران',
      stocks_fx: 'سهام و فارکس',
      journal: 'ژورنال',
      help: 'راهنما',
      features_limits: 'امکانات و حدود',
      features_yes: 'انجام می‌شود: اسکن، تحلیل چنداندیکاتوره، همبستگی، فاندینگ/OI، Fear&Greed، تقویم، نمودار، آزمایشی، سهام/فارکس، ژورنال.',
      features_no: 'انجام نمی‌شود: تضمین سود، سفارش واقعی روی صرافی، پوشش کامل اخبار ژئوپلیتیک.',
      quick_guide: 'راهنمای سریع',
      g1: '۱. اسکنر را بزنید و بهترین رتبه را باز کنید',
      g2: '۲. تقویم و همبستگی را چک کنید',
      g3: '۳. نمودار + پلان SL/TP را ببینید',
      g4: '۴. در آزمایشی پوزیشن را تست کنید',
      g5: '۵. ریسک ۱٪ و حد ضرر را جدی بگیرید',
      back_more: '← بیشتر',
      // stocks
      stocks_title: 'سهام و فارکس',
      stocks_desc: 'کلید رایگان Twelve Data لازم است (~۸ درخواست/دقیقه). رمزارز و طلا/نفت بدون کلید کار می‌کنند.',
      api_key: 'API Key',
      btn_stock: 'دریافت و تحلیل سهام/فارکس',
      // journal
      journal_title: 'ژورنال معاملات',
      journal_desc: 'ثبت دستی؛ داده فقط روی همین دستگاه.',
      direction: 'جهت',
      long: 'لانگ',
      short: 'شورت',
      entry: 'ورود',
      exit: 'خروج',
      size_margin: 'حجم / مارجین',
      result_usdt: 'نتیجه (USDT)',
      note: 'یادداشت',
      save_journal: 'ثبت در ژورنال',
      export_csv: 'خروجی CSV',
      clear_journal: 'پاک کردن ژورنال',
      // cmd / cal / ir
      cmd_title: 'طلا و نفت (با تتر)',
      cmd_desc: 'جفت‌های TradFi روی صرافی‌ها: طلا، نقره، نفت WTI و برنت.',
      group: 'گروه',
      core_go: 'طلا + نفت اصلی',
      metals: 'فلزات',
      energy: 'انرژی',
      btn_cmd: 'تحلیل کالاها',
      cal_title: 'تقویم و فاندامنتال',
      cal_desc: 'CPI · NFP · FOMC · GDP و رویدادهای High روی امتیاز و اهرم اثر می‌گذارند.',
      btn_cal: 'به‌روزرسانی تقویم',
      ir_title: 'طلای ایران',
      ir_desc: 'نرخ ۱۸ عیار، مثقال و سکه از منابع عمومی بازار آزاد.',
      btn_ir: 'دریافت نرخ ایران',
      // correlation
      corr_title: 'سلکتر همبستگی',
      corr_basket: 'سبد متنوع پیشنهادی',
      corr_tail: 'وابستگی دم پایین',
      // common
      loading: 'در حال بارگذاری…',
      error: 'خطا',
      lang: 'زبان',
      lang_fa: 'فارسی',
      lang_en: 'English'
    },
    en: {
      app_title: 'Trade Designer Pro Max',
      app_sub: 'Crypto · Stocks · Commodities · Paper',
      online: 'Online',
      offline: 'Offline',
      nav_scan: 'Scan',
      nav_analyze: 'Analyze',
      nav_chart: 'Chart',
      nav_paper: 'Paper',
      nav_more: 'More',
      market_status: 'Market status',
      news_risk: 'Event risk',
      scan_title: 'Market scanner',
      scan_desc: 'Relative ranking of crypto & commodities with technicals, derivatives and calendar. Not financial advice.',
      timeframe: 'Timeframe',
      market: 'Market',
      both: 'Spot + Futures',
      spot_only: 'Spot only',
      fut_only: 'Futures only',
      symbols: 'Symbols',
      preset_top10: 'Top 10',
      preset_cmd: 'Gold+Oil',
      preset_mix: 'Crypto+Cmd',
      preset_metals: 'Metals',
      btn_scan: 'Scan & rank',
      context: 'Context',
      after_scan: 'After scan…',
      analyze_title: 'Single-symbol analysis',
      symbol: 'Symbol',
      manual_candles: 'Manual candles (optional)',
      balance: 'Balance',
      risk_pct: 'Risk %',
      max_lev: 'Max leverage',
      auto_60: 'Auto 60s',
      btn_auto: 'Fetch & full analysis',
      btn_manual: 'Analyze pasted data',
      backtest: 'Simple backtest',
      min_score: 'Min score',
      warmup: 'Warm-up',
      run_bt: 'Run backtest',
      chart_title: 'Candlestick chart',
      chart_type: 'Chart type',
      smart_chart: 'Smart (with plan)',
      tv_full: 'Full TradingView',
      panel_bottom: 'Bottom panel',
      live_15: 'Live 15s',
      hline: 'H-line',
      clear_lines: 'Clear lines',
      reload: 'Reload',
      show_on_chart: 'Show on chart',
      paper_trade: 'Paper trade',
      full_analysis: 'Full analysis',
      paper_title: 'Paper trading',
      paper_desc: 'Simulation with fees and scaled TPs; data stays on device.',
      more_title: 'More tools',
      more_desc: 'Commodities, calendar, Iran gold, stocks/FX, journal and help.',
      gold_oil: 'Gold & Oil',
      calendar: 'News calendar',
      iran_gold: 'Iran gold',
      stocks_fx: 'Stocks & FX',
      journal: 'Journal',
      help: 'Help',
      features_limits: 'Features & limits',
      features_yes: 'Includes: scan, multi-indicator analysis, correlation, funding/OI, Fear&Greed, calendar, charts, paper trading, stocks/FX, journal.',
      features_no: 'Does not: guarantee profit, place live orders, cover all geopolitics.',
      quick_guide: 'Quick guide',
      g1: '1. Run the scanner and open the top rank',
      g2: '2. Check calendar and correlation',
      g3: '3. Review chart + SL/TP plan',
      g4: '4. Test the idea in paper trading',
      g5: '5. Keep ~1% risk and respect stops',
      back_more: '← More',
      stocks_title: 'Stocks & FX',
      stocks_desc: 'Free Twelve Data API key required (~8 req/min). Crypto and gold/oil work without a key.',
      api_key: 'API Key',
      btn_stock: 'Fetch & analyze stock/FX',
      journal_title: 'Trade journal',
      journal_desc: 'Manual log; stored only on this device.',
      direction: 'Side',
      long: 'Long',
      short: 'Short',
      entry: 'Entry',
      exit: 'Exit',
      size_margin: 'Size / margin',
      result_usdt: 'P/L (USDT)',
      note: 'Note',
      save_journal: 'Save entry',
      export_csv: 'Export CSV',
      clear_journal: 'Clear journal',
      cmd_title: 'Gold & Oil (USDT)',
      cmd_desc: 'TradFi pairs on exchanges: gold, silver, WTI and Brent.',
      group: 'Group',
      core_go: 'Core gold + oil',
      metals: 'Metals',
      energy: 'Energy',
      btn_cmd: 'Analyze commodities',
      cal_title: 'Calendar & fundamentals',
      cal_desc: 'CPI · NFP · FOMC · GDP — high-impact events affect score and leverage.',
      btn_cal: 'Refresh calendar',
      ir_title: 'Iran gold',
      ir_desc: '18k, mesghal and coin rates from public free-market sources.',
      btn_ir: 'Fetch Iran rates',
      corr_title: 'Correlation selector',
      corr_basket: 'Diversified basket',
      corr_tail: 'Lower tail dependence',
      loading: 'Loading…',
      error: 'Error',
      lang: 'Language',
      lang_fa: 'فارسی',
      lang_en: 'English'
    }
  };


  /* ترجمه متن‌های ثابت HTML که data-i18n ندارند + TR برای متن‌های پویا */
  var DOMMAP = {"طلای جهانی (XAU/USDT)": "Gold (XAU/USDT)", "PAX Gold / تتر": "PAX Gold / USDT", "Tether Gold / تتر": "Tether Gold / USDT", "نقره (XAG/USDT)": "Silver (XAG/USDT)", "نفت WTI / تتر": "WTI Oil / USDT", "نفت برنت / تتر": "Brent Oil / USDT", "مس / تتر": "Copper / USDT", "گاز طبیعی / تتر": "Natural Gas / USDT", "لیست کالا/طلا بارگذاری شد.": "Commodity/gold list loaded.", "۱۰ رمزارز + طلا/نفت آماده است.": "Top 10 crypto + gold/oil ready.", "۱۰ رمزارز برتر آماده اسکن است.": "Top 10 crypto ready to scan.", "الان داخل/نزدیک انتشار خبر High هستید": "You are inside/near a High-impact release", "ساعات حساس نزدیک خبر مهم": "Sensitive hours near major news", "نزدیک‌ترین High:": "Nearest High:", "افق خبری آرام‌تر": "Calmer news horizon", "بارگذاری…": "Loading…", "دریافت تقویم اقتصادی…": "Fetching economic calendar…", "❌ تقویم در دسترس نبود.": "❌ Calendar unavailable.", "بدون داده تقویم": "No calendar data", "رویداد · منبع": "events · source", "❌ خطا در تقویم": "❌ Calendar error", "📡 به‌روزرسانی تقویم": "📡 Refresh calendar", "⛔ پنجره خبری پرریسک": "⛔ High-risk news window", "⚠️ احتیاط خبری": "⚠️ News caution", "👀 رویداد در افق ۴۸س": "👀 Event within 48h", "✓ افق نسبتاً آرام": "✓ Relatively calm horizon", "وضعیت ریسک خبری": "News risk status", "برچسب‌ها:": "Tags:", "برچسب:": "Tag:", "تأثیر روی تحلیل: در blackout ورود فقط با سیگنال خیلی قوی، SL پهن‌تر، اهرم حداکثر ۳×. ژئوپلیتیک": "Impact on analysis: during blackout enter only on very strong signals, wider SL, max leverage 3×. Geopolitics", "رویدادهای مهم (نزدیک)": "Key upcoming events", "موردی برای نمایش نیست.": "Nothing to show.", "· پیش‌بینی": "· forecast", "· قبلی": "· previous", "· واقعی": "· actual", "صعودی": "Bullish", "نزولی": "Bearish", "خنثی": "Neutral", "زنده": "Live", "زمینه در دسترس نبود": "Context unavailable", "روند بالای EMA20/50": "Trend above EMA20/50", "روند زیر EMA20/50": "Trend below EMA20/50", "روند ترکیبی": "Mixed trend", "بالای EMA200": "Above EMA200", "زیر EMA200": "Below EMA200", "RSI اشباع فروش": "RSI oversold", "RSI اشباع خرید": "RSI overbought", "RSI مومنتوم +": "RSI momentum +", "RSI مومنتوم -": "RSI momentum -", "RSI خنثی": "RSI neutral", "Stoch فروش": "Stoch oversold", "Stoch خرید": "Stoch overbought", "ADX ضعیف": "ADX weak", "BB پایین": "BB lower", "BB بالا": "BB upper", "حجم": "Volume", "همسویی BTC": "BTC alignment", "فاندینگ بالا": "High funding", "فاندینگ منفی": "Negative funding", "L/S لانگ": "L/S long-heavy", "L/S شورت": "L/S short-heavy", "ترس شدید": "Extreme fear", "طمع": "Greed", "پنجره خبری High (ورود پرریسک)": "High-impact news window (risky entry)", "نزدیک رویداد اقتصادی مهم": "Near major economic event", "رویداد متوسط در افق": "Medium event on horizon", "سطح مقابل قبل از TP1": "Opposing level before TP1", "لیکویید نزدیک SL": "Liquidation near SL", "پنجره خبری High: ورود اختیاری و با حجم کمتر؛ اسپرد و اسلیپیج بالا محتمل است.": "High-impact window: entry optional and with reduced size; wide spread and slippage likely.", "ورود لانگ": "Long entry", "ورود شورت": "Short entry", "ورود": "Entry", "اهرم": "Leverage", "لیکویید≈": "Liq≈", "لیکویید": "Liquidation", "مارجین": "Margin", "ریسک SL": "Risk to SL", "ریسک تا SL": "Risk to SL", "۵۰٪ TP1 + SL به ورود، ۳۰٪ TP2، بقیه TP3/EMA20.": "50% at TP1 + SL to entry, 30% at TP2, rest TP3/EMA20.", "سوگیری صعودی": "Bullish bias", "سوگیری نزولی": "Bearish bias", "بدون سیگنال واضح": "No clear signal", "امتیاز": "Score", "٪ · ATR": "% · ATR", "حمایت": "Support", "· مقاومت": "· Resistance", "⛔ پنجره خبری High — ورود پرریسک؛ حجم کمتر و SL پهن‌تر اعمال شد.": "⛔ High-impact news window — risky entry; reduced size and wider SL applied.", "اسپات": "Spot", "فیوچرز": "Futures", "به‌خاطر پنجره خبری، ورود اسپات پیشنهاد نمی‌شود مگر صبر تا بعد از خبر.": "Because of the news window, spot entry is not suggested; wait until after the release.", "فعلاً ورود اسپات پیشنهاد نمی‌شود.": "No spot entry suggested for now.", "جهت واضح نیست.": "Direction is unclear.", "جزئیات سیگنال": "Signal details", "📊 نمایش روی نمودار": "📊 Show on chart", "🧪 معامله آزمایشی": "🧪 Paper trade", "دریافت…": "Fetching…", "❌ دریافت نشد": "❌ Fetch failed", "· خبر:": "· news:", "❌ خطای شبکه": "❌ Network error", "📡 دریافت خودکار و تحلیل کامل": "📡 Auto-fetch & full analysis", "حداقل ۶۰ کندل": "At least 60 candles", "اسکن…": "Scanning…", "زمینه بازار + تقویم…": "Market context + calendar…", "Fear&amp;Greed در دسترس نبود": "Fear&amp;Greed unavailable", "ریسک خبری:": "News risk:", "جزئیات کامل در تب «تقویم». اخبار ژئوپلیتیک خارج از تقویم را جداگانه چک کنید.": "Full details in the Calendar tab. Check out-of-calendar geopolitical news separately.", "نماد ·": "symbols ·", "🚀 شروع اسکن و رتبه‌بندی": "🚀 Start scan & ranking", "اسکن": "Scan", "❌ خطا": "❌ Error", "داده‌ای نبود": "No data", "پیشنهاد برتر (نسبی)": "Top pick (relative)", "٪ · Edge≈": "% · Edge≈", "جهت واضح نیست؛ ترجیحاً معامله نکنید.": "Direction unclear; prefer not to trade.", "جهت:": "Direction:", "تحلیل جزئی / مدیریت سرمایه": "Detailed analysis / money management", "تحلیل جزئی": "Detailed analysis", "رتبه‌بندی": "Ranking", "٪ ·": "% ·", "تحلیل": "Analyze", "لانگ": "Long", "شورت": "Short", "تحلیل کالا…": "Analyzing commodities…", "دریافت کندل طلا و کالاها…": "Fetching gold & commodity candles…", "داده کالایی دریافت نشد. VPN/صرافی را بررسی کنید یا بعداً دوباره تلاش کنید.": "No commodity data. Check VPN/exchange or retry later.", "قوی‌ترین سیگنال کالا (نسبی)": "Strongest commodity signal (relative)", "٪ · ADX": "% · ADX", "نتایج": "Results", "جزئیات": "Details", "نماد کالا ·": "commodity symbols ·", "📡 تحلیل طلا و کالاها": "📡 Analyze gold & commodities", "کالا:": "Commodity:", "تومان": "Toman", "در حال دریافت از منبع عمومی بازار ایران…": "Fetching from public Iranian market source…", "❌ دریافت نرخ ایران ممکن نشد (شبکه یا مسدودی منبع).": "❌ Could not fetch Iran rates (network or blocked source).", "📡 دریافت نرخ طلا و سکه ایران": "📡 Fetch Iran gold & coin rates", "طلای ۱۸ عیار (گرم)": "18k gold (gram)", "سکه امامی": "Emami coin", "سکه بهار آزادی": "Bahar Azadi coin", "نیم‌سکه": "Half coin", "ربع‌سکه": "Quarter coin", "سکه گرمی": "Gram coin", "طلای آب‌شده": "Melted gold", "انس جهانی (دلار)": "Global ounce (USD)", "انس (ریال/تومان منبع)": "Ounce (source Rial/Toman)", "نرخ‌های طلا و سکه ایران": "Iran gold & coin rates", "فشار نسبی صعودی روی طلای داخلی/جهانی": "Relative bullish pressure on domestic/global gold", "فشار نسبی نزولی": "Relative bearish pressure", "نوسان محدود / بدون جهت قوی در تغییر روزانه": "Limited range / no strong daily direction", "برداشت لحظه‌ای از تغییر درصد:": "Snapshot from % change:", ". این جایگزین تحلیل کندلی نیست.": ". This does not replace candle analysis.", "منبع: داده عمومی Navasan (بازار آزاد). کارگزاری/صرافی ایرانی ممکن است نرخ متفاوت بدهد.": "Source: public Navasan data (free market). Iranian brokers/exchanges may quote different rates.", "✓ به‌روز ·": "✓ Updated ·", "کندل کافی نیست — اول دریافت/اسکن کنید": "Not enough candles — fetch/scan first", "سیگنالی نبود": "No signals", "معاملات": "Trades", "نرخ برد": "Win rate", "مجموع R": "Total R", "میانگین R": "Average R", "باخت متوالی": "Losing streak", "بدون کارمزد/اسلیپیج؛ روی نمونه کوچک یا رژیم متفاوت قابل‌اتکا نیست.": "No fees/slippage; unreliable on small samples or different regimes.", "کلید Twelve Data را در تب سهام وارد کنید.": "Enter your Twelve Data key in the Stocks tab.", "خطای Twelve Data": "Twelve Data error", "کندل کافی نیست": "Not enough candles", "دریافت کندل…": "Fetching candles…", "از": "of", "نماد و قیمت ورود لازم است.": "Symbol and entry price are required.", "✓ ثبت شد": "✓ Saved", "هنوز موردی ثبت نشده.": "Nothing recorded yet.", "جمع P/L:": "Total P/L:", "🟢 لانگ": "🟢 Long", "🔴 شورت": "🔴 Short", "ژورنال پاک شود؟": "Clear the journal?", "خط": "Line", "مقاومت": "Resistance", "سوگیری:": "Bias:", "· امتیاز": "· score", "٪": "%", "خطوط روی نمودار: ورود": "Lines on chart: entry", "فعلاً پلان معاملاتی رسم نشد (جهت واضح نیست).": "No trade plan drawn (direction unclear).", "❌ داده دریافت نشد (VPN/نماد را بررسی کنید)": "❌ No data (check VPN/symbol)", "روی نمودار بزنید تا خط افقی بگذارید": "Tap the chart to place a horizontal line", "❌ بارگذاری کتابخانه نمودار ممکن نشد؛ اینترنت/VPN را بررسی کنید.": "❌ Chart library failed to load; check internet/VPN.", "SL (ورود)": "SL (entry)", "تحلیل…": "Analyzing…", "دریافت داده و تحلیل کامل…": "Fetching data & full analysis…", "❌ داده دریافت نشد": "❌ No data received", "🎯 دریافت پیشنهاد برنامه": "🎯 Get plan suggestion", "پیشنهاد برای": "Suggestion for", "٪ · قیمت": "% · price", "برنامه فعلاً ورودی پیشنهاد نمی‌کند. بهترین تصمیم هم گاهی «صبر» است؛ نماد/تایم‌فریم دیگری را امتحان کنید.": "The plan suggests no entry for now. Sometimes the best decision is to wait; try another symbol/timeframe.", "اهرم · لیکویید≈": "Leverage · Liq≈", "ثبت معامله آزمایشی با این پیشنهاد": "Record paper trade with this plan", "📝": "📝", "⚠️ همین معامله از قبل باز است.": "⚠️ This trade is already open.", "❌ موجودی آزمایشی کافی نیست.": "❌ Insufficient paper balance.", "✓ معامله آزمایشی ثبت شد.": "✓ Paper trade recorded.", "بستن دستی": "Close manually", "همه معاملات و موجودی آزمایشی ریست شود؟": "Reset all paper trades and balance?", "ارزش حساب": "Account value", "سود/زیان کل": "Total P/L", "معاملات بسته": "Closed trades", "PF · میانگین R": "PF · Avg R", "· الان": "· now", "TP رسیده:": "TP hit:", "/3 · باقی‌مانده": "/3 · remaining", "معامله بازی نیست. از «پیشنهاد برنامه» یک معامله آزمایشی ثبت کنید.": "No open trades. Record a paper trade from “Plan suggestion”.", "کارمزد": "Fees", "هنوز معامله‌ای بسته نشده.": "No closed trades yet.", "✅ سود": "✅ Profit", "❌ زیان": "❌ Loss", "٪ مارجین ·": "% margin ·", "خروج (میانگین)": "Exit (avg)", "سود/زیان ناخالص": "Gross P/L", "کارمزدها": "Fees", "سود/زیان خالص": "Net P/L", "ارزش حساب:": "Account value:", "· کل:": "· total:", "متوجه شدم": "Got it", "بستن": "Close", "برنامه پیشنهاد می‌دهد": "The app suggests", "حداقل دو نماد با کندل کافی لازم است": "At least two symbols with enough candles are required", "همبستگی": "Correlation", "داده کافی نیست": "Not enough data", "سلکتر همبستگی": "Correlation selector", "بنچمارک:": "Benchmark:", "· روش: Spearman · دم: ۱۰٪": "· method: Spearman · tail: 10%", "سبد متنوع پیشنهادی": "Suggested diversified basket", "میانگین ρ جفت‌ها:": "Average pair ρ:", "وابستگی دم پایین به": "Lower-tail dependence on", "دم مشترک قوی": "Strong joint tail", "متوسط": "Moderate", "تنوع‌بخش": "Diversifying", "ماتریس Spearman (خلاصه)": "Spearman matrix (summary)", "خوشه‌های هم‌بسته (|ρ|≥۰٫۷)": "Correlated clusters (|ρ|≥0.7)", "× = ضریب حجم پیشنهادی نسبت به بنچمارک (هرچه λL بالاتر، حجم کمتر).": "× = suggested size multiplier vs benchmark (higher λL, smaller size).", "همبستگی گذشته را نشان می‌دهد؛ در شوک‌ها وابستگی دم معمولاً بیشتر می‌شود.": "Correlation reflects the past; tail dependence usually rises in shocks.", "تأثیر روی تحلیل: در blackout ورود فقط با سیگنال خیلی قوی، SL پهن‌تر، اهرم حداکثر ۳×. ژئوپلیتیک خارج از تقویم را جداگانه چک کنید.": "Impact on analysis: during blackout enter only on very strong signals, wider SL, max leverage 3×. Check out-of-calendar geopolitics separately.", "به‌خاطر پنجره خبری، ورود اسپات پیشنهاد نمی‌شود مگر صبر تا بعد از انتشار.": "Because of the news window, spot entry is not suggested; wait until after the release.", "منبع: داده عمومی Navasan (بازار آزاد). کارگزاری/صرافی ایرانی ممکن است نرخ متفاوت بدهد. برای سیگنال تکنیکال دقیق، تاریخچه را دستی وارد کنید.": "Source: public Navasan data (free market). Iranian brokers/exchanges may quote different rates. For an accurate technical signal, enter history manually.", "📊 نتیجه معامله بسته‌شده": "📊 Closed trade result", "× = ضریب حجم پیشنهادی نسبت به بنچمارک (هرچه λL بالاتر، حجم کمتر)": "× = suggested size multiplier vs benchmark (higher λL, smaller size)", "همبستگی گذشته را نشان می‌دهد؛ در شوک‌ها وابستگی دم معمولاً بیشتر می‌شود. جایگزین تحلیل نیست.": "Correlation reflects the past; tail dependence usually rises in shocks. Not a substitute for analysis.", "موجودی آزاد": "Free balance", "⚡ فیوچرز": "⚡ Futures", "🟢 اسپات": "🟢 Spot", "🏆 پیشنهاد برتر (نسبی)": "🏆 Top pick (relative)", "📋 رتبه‌بندی": "📋 Ranking", "🏆 قوی‌ترین سیگنال کالا (نسبی)": "🏆 Strongest commodity signal (relative)", "📋 نتایج": "📋 Results", "📂 معاملات باز": "📂 Open trades", "📜 تاریخچه": "📜 History", "طراح معامله Pro Max": "Trade Designer Pro Max", "طراح معامله Pro": "Trade Designer Pro", "فا": "FA", "اسکنر ۱۰ رمزارز برتر، طلا و نفت با تتر، طلای ریال، تکنیکال و تقویم اقتصادی": "Top-10 crypto scanner, gold & oil in USDT, Rial gold, technicals and economic calendar", "در حال آماده‌سازی زمینه…": "Preparing market context…", "بارگذاری تقویم…": "Loading calendar…", "۱۵ دقیقه": "15 min", "۱ ساعت": "1 hour", "۴ ساعت": "4 hours", "روزانه": "Daily", "اسپات + فیوچرز": "Spot + Futures", "فقط اسپات": "Spot only", "فقط فیوچرز": "Futures only", "پس از اسکن…": "After scan…", "جفت‌های TradFi روی صرافی‌ها: طلای جهانی، توکن طلا، نقره، نفت WTI و برنت.": "TradFi pairs on exchanges: global gold, gold tokens, silver, WTI and Brent oil.", "۱۵م": "15m", "۱س": "1h", "۴س": "4h", "۱ر": "1d", "گروه": "Group", "طلا + نفت اصلی": "Core gold + oil", "فلزات": "Metals", "انرژی": "Energy", "CPI · NFP · نرخ بهره/FOMC · GDP و رویدادهای High. روی امتیاز، اطمینان و پیشنهاد معامله اعمال می‌شود.": "CPI · NFP · interest rates/FOMC · GDP and High-impact events. Applied to score, confidence and trade suggestions.", "نرخ لحظه‌ای ۱۸ عیار، مثقال و سکه از منابع عمومی بازار آزاد. برای تحلیل کندلی تاریخچه را در تک‌نماد وارد کنید.": "Live 18k, mesghal and coin rates from public free-market sources. For candle analysis, enter history in Single Symbol.", "JSON یا CSV": "JSON or CSV", "انجام می‌شود:": "What it does:", "اسکن رمزارز و کالا، تحلیل تکنیکال چنداندیکاتوره، فاندینگ/OI، Fear&Greed، تقویم CPI/NFP/FOMC، نمودار کندلی + TradingView، معامله آزمایشی با سود/زیان واقعی‌نما، سهام و فارکس (Twelve Data)، ژورنال محلی.": "Crypto & commodity scan, multi-indicator technicals, funding/OI, Fear&Greed, CPI/NFP/FOMC calendar, candle chart + TradingView, realistic paper trading, stocks & forex (Twelve Data), local journal.", "انجام نمی‌شود:": "What it does not do:", "تضمین سود، سفارش واقعی روی صرافی، پوشش کامل اخبار ژئوپلیتیک.": "Guaranteed profit, real exchange orders, full geopolitical news coverage.", "۱. اسکنر را بزنید و بهترین رتبه را باز کنید": "1. Run the scanner and open the top rank", "رتبه": "Rank", "۲. تقویم را برای خبرهای High چک کنید": "2. Check the calendar for High-impact news", "خبر": "News", "۳. نمودار + پلان SL/TP را ببینید": "3. View the chart + SL/TP plan", "پلان": "Plan", "۴. در آزمایشی پوزیشن را تست کنید": "4. Test the position in Paper mode", "تست": "Test", "۵. ریسک ۱٪ و حد ضرر را جدی بگیرید": "5. Take 1% risk and your stop-loss seriously", "حفظ": "Protect", "برای سهام آمریکا و جفت‌ارزها کلید رایگان Twelve Data لازم است (حدود ۸ درخواست/دقیقه). رمزارز و طلا/نفت بدون کلید کار می‌کنند.": "US stocks and forex pairs need a free Twelve Data key (~8 requests/min). Crypto and gold/oil work without a key.", "کلید از twelvedata.com": "Key from twelvedata.com", "طلا": "Gold", "ثبت دستی معاملات واقعی یا یادداشت‌ها. داده فقط روی همین دستگاه ذخیره می‌شود.": "Manually log real trades or notes. Data is stored on this device only.", "جهت": "Direction", "خروج": "Exit", "حجم / مارجین": "Size / margin", "نتیجه (USDT)": "Result (USDT)", "خودکار اگر خروج باشد": "Auto if exit is set", "یادداشت": "Note", "دلیل ورود، احساس، درس…": "Reason, feeling, lesson…", "هوشمند (با پلان معامله)": "Smart (with trade plan)", "TradingView کامل": "Full TradingView", "بولینگر": "Bollinger", "پلان و S/R": "Plan & S/R", "بدون": "None", "➖ خط افقی": "➖ Horizontal line", "🗑 پاک‌کردن خطوط": "🗑 Clear lines", "🔄 بازخوانی": "🔄 Reload", "پس از بارگذاری، ورود/SL/TP پیشنهادی روی نمودار رسم می‌شود.": "After loading, suggested entry/SL/TP is drawn on the chart.", "📈 تحلیل کامل": "📈 Full analysis", "🧪 معامله آزمایشی (بدون پول واقعی)": "🧪 Paper trading (no real money)", "برنامه پیشنهاد می‌دهد، شما با موجودی مجازی ثبت می‌کنید. SL/TP، خروج پله‌ای (۵۰/۳۰/۲۰٪)، SL به ورود بعد از TP1، لیکویید و کارمزد شبیه‌سازی می‌شود. نتایج را با ریسک واقعی یکی نگیرید.": "The app suggests; you record with a virtual balance. SL/TP, scaled exits (50/30/20%), SL to entry after TP1, liquidation and fees are simulated. Do not equate results with real risk.", "🎯 پیشنهاد برنامه": "🎯 Plan suggestion", "⚙️ تنظیمات حساب آزمایشی": "⚙️ Paper account settings", "موجودی اولیه": "Starting balance", "ریسک ٪ هر معامله": "Risk % per trade", "کارمزد اسپات ٪": "Spot fee %", "کارمزد فیوچرز ٪": "Futures fee %", "♻️ ریست حساب آزمایشی": "♻️ Reset paper account"};
  var REV = {}; Object.keys(DOMMAP).forEach(function (k) { var v = DOMMAP[k]; if (REV[v] === undefined) REV[v] = k; else REV[v] = null; });
  function TR(fa, en) { return lang === 'en' && en != null ? en : fa; }
  window.TR = TR;
  function applyDom() {
    [].forEach.call(document.querySelectorAll('[data-fa][data-en]'), function (e) { e.textContent = lang === 'en' ? e.getAttribute('data-en') : e.getAttribute('data-fa'); });
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), n, nodes = [];
    while ((n = w.nextNode())) { var p = n.parentNode && n.parentNode.nodeName; if (p !== 'SCRIPT' && p !== 'STYLE') nodes.push(n); }
    nodes.forEach(function (node) {
      var raw = node.__fa != null ? node.__fa : node.nodeValue, tr = raw.trim();
      if (!tr) return;
      if (node.__fa == null && lang === 'fa' && REV.hasOwnProperty(tr) && REV[tr]) { node.nodeValue = raw.replace(tr, REV[tr]); return; }
      if (!DOMMAP.hasOwnProperty(tr)) return;
      if (node.__fa == null) node.__fa = raw;
      node.nodeValue = lang === 'en' ? raw.replace(tr, DOMMAP[tr]) : node.__fa;
    });
    [].forEach.call(document.querySelectorAll('[placeholder]'), function (el) {
      var raw = el.__faPh != null ? el.__faPh : el.getAttribute('placeholder');
      if (DOMMAP.hasOwnProperty(raw)) { el.__faPh = raw; el.setAttribute('placeholder', lang === 'en' ? DOMMAP[raw] : raw); }
    });
    [].forEach.call(document.querySelectorAll('meta[name="description"],meta[name="apple-mobile-web-app-title"]'), function (el) {
      var raw = el.__faC != null ? el.__faC : el.getAttribute('content');
      if (DOMMAP.hasOwnProperty(raw)) { el.__faC = raw; el.setAttribute('content', lang === 'en' ? DOMMAP[raw] : raw); }
    });
  }

  function t(key) {
    var d = DICT[lang] || DICT.fa;
    return (d[key] != null ? d[key] : (DICT.fa[key] != null ? DICT.fa[key] : key));
  }

  function apply() {
    document.documentElement.lang = lang === 'en' ? 'en' : 'fa';
    document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      if (k) el.textContent = t(k);
    });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var k = el.getAttribute('data-i18n-html');
      if (k) el.innerHTML = t(k);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      var k = el.getAttribute('data-i18n-placeholder');
      if (k) el.setAttribute('placeholder', t(k));
    });
    document.querySelectorAll('[data-i18n-title]').forEach(function (el) {
      var k = el.getAttribute('data-i18n-title');
      if (k) el.setAttribute('title', t(k));
    });

    // option labels inside known selects
    var sm = document.getElementById('scanMode');
    if (sm && sm.options.length >= 3) {
      sm.options[0].text = t('both');
      sm.options[1].text = t('spot_only');
      sm.options[2].text = t('fut_only');
    }
    var cm = document.getElementById('cMode');
    if (cm && cm.options.length >= 2) {
      cm.options[0].text = t('smart_chart');
      cm.options[1].text = t('tv_full');
    }
    var cmdList = document.getElementById('cmdList');
    if (cmdList && cmdList.options.length >= 3) {
      cmdList.options[0].text = t('core_go');
      cmdList.options[1].text = t('metals');
      cmdList.options[2].text = t('energy');
    }
    var jDir = document.getElementById('jDir');
    if (jDir && jDir.options.length >= 2) {
      jDir.options[0].text = t('long');
      jDir.options[1].text = t('short');
    }

    var pill = document.getElementById('livePill');
    if (pill) pill.textContent = navigator.onLine ? t('online') : t('offline');

    var btnFa = document.getElementById('langFa');
    var btnEn = document.getElementById('langEn');
    if (btnFa) btnFa.classList.toggle('on', lang === 'fa');
    if (btnEn) btnEn.classList.toggle('on', lang === 'en');

    applyDom();
    document.title = t('app_title');
    try { window.dispatchEvent(new Event('txlang')); } catch (e) {}
  }

  function setLang(next) {
    if (next !== 'fa' && next !== 'en') return;
    lang = next;
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
    apply();
  }

  function getLang() { return lang; }

  window.TXI18n = { t: t, setLang: setLang, getLang: getLang, apply: apply, DICT: DICT };
  window.t = t;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', apply);
  } else {
    apply();
  }
})();
