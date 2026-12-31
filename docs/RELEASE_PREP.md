# تجهيز قاعدة بيانات مدينة الأساطير

## إنشاء الجداول
1. أنشئ مشروع Supabase جديدًا من لوحة Supabase.
2. افتح **SQL Editor** ثم **New query**.
3. افتح الملف `supabase/schema.sql` في GitHub.
4. انسخ محتوى الملف كاملًا والصقه في SQL Editor.
5. اضغط **Run**.
6. افتح **Table Editor** وتأكد من ظهور `player_reports` و`admin_bans`.

الجداول مفعّل عليها RLS ولا توجد سياسات وصول عامة. الوصول المقصود سيكون من خادم Node فقط باستخدام مفتاح Supabase السري؛ لا تمنح تطبيق المتصفح صلاحية مباشرة على هذه الجداول.

## متغيرات Render للمرحلة التالية
أضفها في **Render > الخدمة > Environment** بعد ربط مشروع Supabase من جهة الخادم:

- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY`
- `ADMIN_PASSWORD`

لا تضع قيمها في GitHub أو في ملفات JavaScript أو في المحادثة. الكود الحالي يجهز الجداول فقط؛ عمليات البلاغات والحظر الإداري ستُفعّل في مرحلة ربط Supabase، بعد إنشاء المشروع وتشغيل SQL.

## TURN لاحقًا
الخادم جاهز لقراءة `TURN_URLS` و`TURN_SECRET` من Render Environment. يصدر بيانات دخول TURN مؤقتة عبر `/rtc-config`، ولا يرسل السر المشترك إلى المتصفح. اترك المتغيرين غير مضبوطين إلى أن يكون لديك خادم TURN متوافق مع TURN REST shared-secret.

## Node وThree.js
يتطلب المشروع Node 22.x عبر `package.json`. إصدار Three.js بقي `0.128.0` دون تحديث.
