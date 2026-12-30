# مدينة الأساطير — iPhone

فرع تجهيز تطبيق iOS مستقل عن النسخة المنشورة ونسخة Android.

- ملفات اللعبة تُضمّن محليًا داخل تطبيق Capacitor.
- الاتصال الجماعي يستخدم خادم اللعبة الحالي عبر WSS.
- لا يغيّر هذا الفرع ملفات فرع main.

## تجهيز مشروع iOS على macOS مع Xcode
```bash
npm install
npx cap add ios
npx cap sync ios
npx cap open ios
```

بناء IPA وتوزيعه يتطلب توقيع Apple وشهادات مناسبة وحساب Apple Developer. هذا الفرع ليس IPA جاهزًا بعد.
