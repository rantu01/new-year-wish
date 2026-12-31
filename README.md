# Happy New Year Wish Cards 💖

মিষ্টি Happy New Year উইশ কার্ডের ওয়েবসাইট — সাধারণ মানুষ নাম, ছবি, সম্পর্ক আর বার্তা দিয়ে কার্ড বানিয়ে গোপন link পাঠাতে পারে; যাকে পাঠানো হবে সে শুধু নিজের কার্ডটাই দেখবে, love reaction দিতে পারবে, আর কার্ডটা PNG ছবি হিসেবে download-ও করতে পারবে। Admin সব কার্ড দেখতে ও manage করতে পারবে।

A sweet Happy New Year wish-card website. Normal users create a card with a name, photo, relationship and message, then send a private link. The recipient sees only their own card, can react with love reactions, and can download the card as a PNG image. The admin can view and manage every card.

## চালানো / Run locally

শুধু Node.js 18+ লাগবে — কোনো `npm install` লাগবে না, external dependency নেই।

```bash
# 1) .env.example কপি করে .env বানাও
cp .env.example .env

# 2) .env ফাইলে নিজের admin password বসাও
#    ADMIN_PASSWORD=তোমার-নিজের-শক্তিশালী-password

# 3) server চালাও
npm start
```

তারপর browser-এ খোলো: <http://localhost:3000>

- **Admin Panel:** <http://localhost:3000/admin> — সাধারণ user-এর পেজে admin-এর কোনো link/button নেই। ঢুকতে `.env`-এ দেওয়া `ADMIN_PASSWORD` লাগবে, password server-এ যাচাই হয়।
- ⚠️ **অবশ্যই নিজের password বসাও।** Source code-এ কোনো আসল password দেওয়া নেই। `ADMIN_PASSWORD` না বসালে admin login বন্ধ থাকবে।

You only need Node.js 18+. No `npm install`, no external dependencies. Copy `.env.example` to `.env`, set your own `ADMIN_PASSWORD`, then run `npm start` and open <http://localhost:3000>. The admin panel lives at `/admin` and is never linked from the normal UI.

## কীভাবে কাজ করে / How it works

- **কার্ড বানাও:** নাম, সম্পর্ক (বন্ধু / প্রিয় মানুষ / বাবা-মা / পরিবার / ভাই-বোন / শিক্ষক), ছবি, বার্তা, তোমার নাম। সম্পর্ক অনুযায়ী কার্ডের রঙ আর wording বদলে যায়।
- **ছবি save থাকে:** ছবি browser-এ compress হয়ে server-এর `uploads/` folder-এ save হয়, তাই reload করলেও বা অন্য ফোনে link খুললেও ছবি হারায় না।
- **গোপন link:** প্রতিটা কার্ডের link-এ অনুমান-করা-যায়-না এমন random code থাকে (`/wish/<code>`)। Recipient শুধু নিজের কার্ডটাই দেখতে পায়।
- **আমার কার্ড:** যে browser থেকে কার্ড বানানো হয়েছে, শুধু সেই browser-এই নিজের কার্ডের তালিকা দেখা যায় (creator token `localStorage`-এ থাকে)।
- **Admin:** সবার সব কার্ড দেখা, search, বদলানো, বন্ধ/চালু করা, মোছা আর PNG download — সবই করা যায়।
- **Animation:** পড়তে থাকা hearts একটাই হালকা canvas-এ চলে (সীমিত সংখ্যা, tab লুকালে থেমে যায়, reduced-motion সম্মান করে), তাই lag করে না।

## ফাইল / Files

```
server.js          Node.js server (API + static files, কোনো dependency নেই)
public/index.html  পেজের কাঠামো
public/styles.css  sweet pink/purple UI
public/app.js      সব frontend logic (hearts canvas, countdown, কার্ড, admin)
data/db.json       কার্ডের database (প্রথম চালালে নিজে তৈরি হবে)
uploads/           আপলোড করা ছবি
.env.example       ADMIN_PASSWORD আর PORT-এর নমুনা
```

## Deploy করা / Deployment

এই version-টা **Node.js host-এ persistent disk**সহ চালাতে হবে, কারণ কার্ড `data/db.json`-এ আর ছবি `uploads/` folder-এ save হয়।

- ✅ ভালো: VPS, Railway/Render/Fly.io-এর persistent volume, বা নিজের computer/server।
- ⚠️ Vercel/Netlify-এর মতো serverless/static hosting-এ disk স্থায়ী থাকে না — সেখানে কার্ড আর ছবি হারিয়ে যেতে পারে।
- বড় আকারে চালাতে চাইলে `server.js`-এর JSON database বদলে PostgreSQL/MongoDB আর `uploads/` বদলে S3/Cloudinary-এর মতো object storage ব্যবহার করো।
- Production-এ অবশ্যই HTTPS ব্যবহার করো, আর শক্তিশালী `ADMIN_PASSWORD` দাও।

This version needs a Node.js host with a **persistent disk** (cards live in `data/db.json`, photos in `uploads/`). A VPS or a platform with a persistent volume works well. On serverless/static hosts the disk is ephemeral and data can be lost — for scale, swap the JSON file for PostgreSQL/MongoDB and `uploads/` for object storage such as S3 or Cloudinary. Always use HTTPS and a strong `ADMIN_PASSWORD` in production.

## নিরাপত্তা / Security notes

- Admin password কখনো source code-এ লেখা নেই — শুধু `ADMIN_PASSWORD` environment variable থেকে আসে, server-এ যাচাই হয়, session cookie `HttpOnly`।
- Wish code আর creator token `crypto` random দিয়ে তৈরি — অনুমান করা যায় না।
- ছবির ধরন (JPG/PNG/WebP) আর আকার যাচাই করা হয়; file path-এ directory traversal বন্ধ।
- Creator শুধু নিজের কার্ড, recipient শুধু নিজের কার্ডটাই দেখতে পায়।
